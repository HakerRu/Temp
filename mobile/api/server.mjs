import { translate } from "./translate.mjs";
import { action, check } from "./actions.mjs";
import { createServer } from "node:http";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { parseEnv } from "node:util";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { isIPv4 } from "node:net";
import { resolve } from "node:path";
import { nutrition } from "./nutrition.mjs";
import { provider } from "./fatsecret.mjs";
// Keep credentials on the server. Editing .env invalidates the catalog/token cache.
let previousEnv, fsApi;
function fatSecret() {
  const source = existsSync(".env") ? readFileSync(".env", "utf8") : "";
  if (source !== previousEnv) {
    fsApi = provider({ ...parseEnv(source), ...process.env }, fetch, translate);
    previousEnv = source;
  }
  return fsApi;
}
// The desktop PostgreSQL profile lives outside Git and the Expo client.
const profile = ".data/database.json";
const pool = new pg.Pool(
  existsSync(profile)
    ? JSON.parse(readFileSync(profile, "utf8"))
    : {
        host: resolve(".data"),
        user: "temp",
        database: "postgres",
        port: 55572,
      },
);
await pool.query(readFileSync("api/schema.sql", "utf8"));
if (!existsSync(".data/keys"))
  writeFileSync(
    ".data/keys",
    JSON.stringify({ anna: randomUUID(), coach: randomUUID() }),
    { mode: 0o600 },
  );
const keys = JSON.parse(readFileSync(".data/keys"));
const local = existsSync(".env.local")
  ? readFileSync(".env.local", "utf8")
  : "";
const preserved = local
  .split(/\r?\n/)
  .filter((line) => line && !/^EXPO_PUBLIC_(ANNA|COACH)=/.test(line));
const next = [
  ...preserved,
  `EXPO_PUBLIC_ANNA=${keys.anna}`,
  `EXPO_PUBLIC_COACH=${keys.coach}`,
  "",
].join("\n");
if (local !== next) writeFileSync(".env.local", next, { mode: 0o600 });
// LAN mode is an explicit opt-in for a local demo on a trusted network.
const host = process.env.TEMP_BIND || "127.0.0.1";
if (
  !isIPv4(host) ||
  !/^(?:127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host)
)
  throw Error("TEMP_BIND должен быть локальным IPv4-адресом Mac");
createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.headers.origin === "http://localhost:8081")
    res.setHeader("Access-Control-Allow-Origin", req.headers.origin);
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") return res.writeHead(204).end();
  let db;
  try {
    check(req.method === "POST" && req.url === "/mobile", "Нет маршрута", 404);
    const login = Object.keys(keys).find(
      (k) => req.headers.authorization === "Bearer " + keys[k],
    );
    check(login, "Войдите снова", 401);
    let raw = "";
    for await (const chunk of req.setEncoding("utf8")) {
      raw += chunk;
      check(raw.length < 16000);
    }
    let payload;
    try {
      payload = JSON.parse(raw);
    } catch {
      check(false, "Неверный формат запроса");
    }
    check(payload && typeof payload.op === "string", "Укажите действие");
    db = await pool.connect();
    await db.query("begin");
    const data =
      payload.section === "nutrition"
        ? await nutrition(db, login, payload, fatSecret())
        : await action(db, login, payload);
    await db.query("commit");
    res
      .writeHead(200, { "Content-Type": "application/json" })
      .end(JSON.stringify(data));
  } catch (e) {
    if (db) await db.query("rollback");
    res
      .writeHead(e.status || 500)
      .end(JSON.stringify({ error: e.status ? e.message : "Ошибка сервера" }));
  } finally {
    db?.release();
  }
}).listen(4377, host);
