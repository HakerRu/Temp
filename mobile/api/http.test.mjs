import { config } from "./config.mjs";
import { test } from "node:test";
import { once } from "node:events";
import assert from "node:assert/strict";
import { mobileServer, pairingCodes } from "./http.mjs";

// Exercise the boundary on a loopback-only listener, with no user data or real PINs.
async function fixture(t, host, codes, execute = async (login) => ({ login })) {
  const server = mobileServer({
    host,
    codes,
    execute,
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  return async (payload, status, headers = {}) => {
    const res = await fetch(
      "http://127.0.0.1:" + server.address().port + "/mobile",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: typeof payload === "string" ? payload : JSON.stringify(payload),
      },
    );
    assert.equal(res.status, status);
    assert.equal(res.headers.get("cache-control"), "no-store");
    return res.json();
  };
}
test("LAN role pairing issues only the selected demo token", async (t) => {
  const codes = pairingCodes();
  assert.notEqual(codes.anna, codes.coach);
  const post = await fixture(t, "192.168.10.1", codes);
  const demo = { op: "demo", role: "coach" };
  await post(demo, 401);
  await post({ ...demo, code: codes.anna }, 401);
  const issued = await post({ ...demo, code: codes.coach }, 200);
  assert.deepEqual(Object.keys(issued), ["token"]);
  const reply = await post({ op: "read", role: "anna" }, 200, {
    Authorization: "Bearer " + issued.token,
  });
  assert.equal(reply.login, "coach");
});
test("Local JSON API checks access, origin and size before accessing records", async (t) => {
  const post = await fixture(t, "127.0.0.1");
  await post({ op: "read" }, 401);
  await post("{", 400);
  await post({ op: "read" }, 415, { "content-type": "text/plain" });
  await post({ op: "read", text: "я".repeat(8000) }, 413);
  await post({ op: "demo", role: "anna" }, 403, {
    origin: "https://example.invalid",
  });
  const origin = "http://localhost:" + config().metroPort;
  const { token } = await post({ op: "demo", role: "anna" }, 200, { origin });
  const reply = await post({ op: "read" }, 200, {
    Authorization: "Bearer " + token,
    origin,
  });
  assert.equal(reply.login, "anna");
});

test("Internal errors do not expose their messages or trigger a new login", async (t) => {
  const post = await fixture(t, "127.0.0.1", null, async () => {
    throw Object.assign(new Error("internal detail"), { status: 401 });
  });
  const { token } = await post({ op: "demo", role: "anna" }, 200);
  const reply = await post({ op: "read" }, 500, {
    Authorization: "Bearer " + token,
  });
  assert.deepEqual(reply, { error: "Ошибка сервера" });
});
