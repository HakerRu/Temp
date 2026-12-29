import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import pg from "pg";
import { nutrition } from "./nutrition.mjs";
import { provider } from "./fatsecret.mjs";
const day = "2025-03-01";
const food = { name: "Тест", meal: 2, grams: 120, m: [110, 8, 2, 15] };
const env = {
  FATSECRET_CLIENT_ID: "test",
  FATSECRET_CLIENT_SECRET: "fixture",
  FATSECRET_CONSUMER_KEY: "consumer",
  FATSECRET_SHARED_SECRET: "fake",
};
function fixture(credentials = env) {
  const calls = [];
  const fs = provider(credentials, async (url, params) => {
    const body = Object.fromEntries(params.body ?? new URL(url).searchParams);
    body.verb = params.method;
    calls.push(body);
    if (url.endsWith("/token"))
      return Response.json({ access_token: "access", expires_in: 3600 });
    if (new URL(url).pathname.endsWith("_token"))
      return new Response("oauth_token=mock&oauth_token_secret=hidden");
    const item = {
      food_id: "1",
      food_entry_id: "3",
      serving_id: "7",
      food_name: "Test",
      food_entry_name: "Test",
      number_of_units: "1",
      meal: "lunch",
      calories: "123",
      fat: "5",
      protein: "8",
      carbohydrate: "11",
      date_int: "20148",
    };
    return Response.json({
      success: { value: "1" },
      food_entry_id: { value: "3" },
      foods: { food: [item] },
      food: { food_name: "Test", servings: { serving: item } },
      food_entries: { food_entry: [item] },
      month: { day: [item] },
    });
  });
  return { calls, fs };
}
async function withDb(fn) {
  const db = new pg.Client({
    host: resolve(".data"),
    database: "postgres",
    port: 55572,
    user: "temp",
  });
  await db.connect();
  try {
    await db.query(
      "begin; create schema test_nutrition; set local search_path=test_nutrition;",
    );
    await db.query(readFileSync("api/schema.sql", "utf8"));
    const { fs, calls } = fixture();
    const as =
      (login) =>
      (op, p = {}) =>
        nutrition(db, login, { op, day, ...p }, fs, (task) => task(db));
    await fn(as("anna"), as("coach"), calls, db);
  } finally {
    await db.query("rollback");
    await db.end();
  }
}
test("Порции, история, избранное, повторы, блюда и граница месяца", () =>
  withDb(async (c) => {
    const first = await c("save", { ...food, day: "2025-02-28" });
    const id = first.items[0].id;
    await c("favorite", { id });
    const copy = await c("copy");
    assert.equal(copy.items.length, 1);
    assert.equal(copy.month.length, 1);
    assert.equal(copy.library[0].uses, 2);
    assert.equal(copy.library[0].favorite, true);
    await assert.rejects(c("copy"));
    const row = copy.items[0];
    assert.equal((await c("save", { ...row, grams: 130 })).items[0].grams, 130);
    assert.equal((await c("template", food)).templates.length, 1);
    assert.equal((await c("remove", { id: row.id })).items.length, 0);
    await assert.rejects(c("save", { ...food, grams: -5 }));
    await assert.rejects(c("save", { ...food, day: "2025-02-30" }));
  }));
test("Вода, шаги, согласие, цели и отзыв доступа", () =>
  withDb(async (c, t) => {
    await assert.rejects(t("overview"), { status: 403 });
    await c("water", { amount: 250 });
    await c("water", { amount: -100 });
    await c("steps", { amount: 4000 });
    await c("share", { enabled: true });
    const goals = [2000, 110, 80, 210, 2100, 7000];
    const a = await t("goals", { goals });
    assert.equal(a.water, 150);
    assert.equal(a.steps, 4000);
    assert.deepEqual((await c("overview")).goals, goals);
    for (const op of [
      "save",
      "water",
      "share",
      "erase",
      "unlink",
      "write",
      "begin",
    ])
      await assert.rejects(t(op, food), { status: 403 });
    await c("share", { enabled: false });
    await assert.rejects(t("month"), { status: 403 });
  }));
test("FatSecret: каталог, OAuth, дневник, изменение, история и отключение на тестовом транспорте", () =>
  withDb(async (c, t, calls, db) => {
    assert.equal((await c("search", { term: "Test" }))[0].food, "1");
    assert.equal((await c("food", { food: "1" }))[0].serving, "7");
    await assert.rejects(c("sync"));
    assert.match((await c("begin")).url, /oauth_token=mock/);
    assert.equal(calls.at(-1).oauth_callback, "oob");
    const a = await c("finish", { code: "12345" });
    assert.equal(calls.at(-1).oauth_verifier, "12345");
    assert.equal(calls.at(-1).verb, "GET");
    assert(a.connected);
    const { rows } = await db.query("SELECT linked,pending FROM nutrition");
    assert(rows[0].linked.sealed);
    assert(!JSON.stringify(rows).includes("hidden"));
    assert.equal(rows[0].pending, null);
    assert(!JSON.stringify(a).includes("hidden"));
    assert.deepEqual((await c("sync"))[0].m, [123, 8, 5, 11]);
    assert.equal(calls.at(-1).method, "food_entries.get.v2");
    assert(calls.at(-1).oauth_signature);
    assert.equal(calls.at(-1).oauth_token, "mock");
    assert.equal((await c("month"))[0].m[0], 123);
    for (const op of ["frequent", "recent", "favorites"])
      assert.equal((await c(op))[0].name, "Test");
    await c("star", { food: "1" });
    await c("write", { ...food, food: "1", serving: "7", qty: 1 });
    assert.equal(calls.at(-1).meal, "dinner");
    await c("write", { ...food, id: "3", qty: 2 });
    assert.equal(calls.at(-1).method, "food_entry.edit");
    await c("erase", { id: "3" });
    assert.equal(calls.at(-1).method, "food_entry.delete");
    await c("copyRemote");
    assert.equal(calls.at(-1).method, "food_entries.copy");
    await c("unlink");
    await assert.rejects(c("sync"));
  }));
test("Без ключей и при ошибке API нет ложного подключения", async () => {
  await assert.rejects(provider({}).grant({ op: "begin" }));
  await assert.rejects(
    provider(env, async () => Response.json({ error: { code: 5 } })).run({
      op: "search",
      day,
      term: "Test",
    }),
  );
});
test("Порция из каталога без привязки дневника: только идентификаторы и количество в БД", () =>
  withDb(async (c, t, calls, db) => {
    const data = { food: "1", serving: "7", qty: 2, meal: 0 };
    const a = await c("portion", data);
    assert.equal(a.connected, false);
    assert.equal(a.items[0].name, "Test");
    assert.deepEqual(a.items[0].m, [246, 16, 10, 22]);
    assert.deepEqual(a.month[0].m, a.items[0].m);
    assert.equal(calls.at(-1).method, "food.get.v6");
    const { rows } = await db.query("SELECT name,macros,units FROM diary");
    assert.equal(rows[0].name, "");
    assert.equal(rows[0].macros, null);
    const id = a.items[0].id;
    const b = await c("portion", { ...data, id, qty: 0.5 });
    assert.equal(b.items[0].m[0], 61.5);
    assert.equal(calls.filter((x) => x.method === "food.get.v6").length, 1);
    await c("share", { enabled: true });
    assert.equal((await t("overview")).items[0].m[0], 61.5);
    await assert.rejects(t("portion", data), { status: 403 });
    await assert.rejects(c("portion", { ...data, serving: "8" }));
    assert.equal((await c("remove", { id })).items.length, 0);
  }));
test("Нет ложного успеха при отказе записи в удалённый дневник", async () => {
  const fs = provider(env, async () =>
    Response.json({ success: { value: "0" } }),
  );
  await assert.rejects(
    fs.run({ op: "erase", day, id: "70" }, { key: "fake", secret: "test" }),
    { status: 502 },
  );
  await assert.rejects(
    fs.grant({ op: "finish", code: "123" }, { at: Date.now() - 620000 }),
  );
});
test("Шаблоны редактируются отдельно, их добавление не портит исходную запись", () =>
  withDb(async (c) => {
    const a = await c("template", food);
    const { id } = a.templates[0];
    const b = await c("template", { ...food, id, name: "Омлет" });
    assert.equal(b.templates[0].name, "Омлет");
    assert.deepEqual(b.items, []);
    await c("save", { ...food, name: "Омлет" });
    const d = await c("remove", { id });
    assert.equal(d.templates.length, 0);
    assert.equal(d.items[0].name, "Омлет");
    await assert.rejects(c("goals", { goals: [2000, 110, 80, 0, 2100, 7000] }));
    await assert.rejects(c("save", { ...food, m: [-1, 2, 3, 4] }));
  }));
test("Публичный поиск и порции используют OAuth 1.0 без токена дневника, в том числе при наличии обеих пар ключей", async () => {
  for (const credentials of [
    env,
    { FATSECRET_CONSUMER_KEY: "consumer", FATSECRET_SHARED_SECRET: "fake" },
  ]) {
    const { fs, calls } = fixture(credentials);
    assert.equal(fs.status.catalog, true);
    await fs.run({ op: "search", term: "Banana", day });
    await fs.run({ op: "food", food: "1", day });
    await fs.run(
      { op: "search", term: "Banana", day },
      { key: "member", secret: "mock" },
    );
    assert.deepEqual(
      calls.map((x) => x.method),
      ["foods.search", "food.get.v6", "foods.search"],
    );
    for (const call of calls) {
      assert.equal(call.oauth_consumer_key, "consumer");
      assert.ok(call.oauth_signature);
      assert.equal(call.oauth_token, undefined);
    }
    await assert.rejects(fs.run({ op: "sync", day }));
  }
});
test("При единственной паре OAuth 2.0 каталог использует один токен, ошибка IP объясняется", async () => {
  const credentials = {
    FATSECRET_CLIENT_ID: "test",
    FATSECRET_CLIENT_SECRET: "fixture",
  };
  const { fs, calls } = fixture(credentials);
  await fs.run({ op: "search", term: "Banana", day });
  await fs.run({ op: "food", food: "1", day });
  assert.equal(calls.length, 3);
  assert.equal(calls[0].grant_type, "client_credentials");
  assert.equal(calls[1].method, "foods.search");
  assert.equal(calls[2].method, "food.get.v6");
  const denied = provider(credentials, async (url) =>
    Response.json(
      url.endsWith("/token")
        ? { access_token: "test", expires_in: 3600 }
        : { error: { code: 21 } },
    ),
  );
  await assert.rejects(
    denied.run({ op: "search", term: "Banana", day }),
    /IP Restrictions/,
  );
});
