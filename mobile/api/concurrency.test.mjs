import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import pg from "pg";
import { transaction } from "./database.mjs";
import { nutrition } from "./nutrition.mjs";

// Exercise real commits and independent readers without touching the application schema.
async function fixture(t) {
  const schema = "race_" + randomUUID().replaceAll("-", "");
  const pool = new pg.Pool({
    host: resolve(".data"),
    database: "postgres",
    user: "temp",
    port: 55572,
    options: "-c search_path=" + schema + " -c lock_timeout=1000",
    connectionTimeoutMillis: 1500,
  });
  t.after(async () => {
    try {
      await pool.query("drop schema if exists " + schema + " cascade");
    } finally {
      await pool.end();
    }
  });
  await pool.query("create schema " + schema);
  await pool.query(readFileSync("api/schema.sql", "utf8"));
  const request =
    (login) =>
    (op, body = {}, provider = {}) =>
      nutrition(
        pool,
        login,
        { day: "2025-03-01", op, ...body },
        { products: { resolve: async () => false }, ...provider },
        (task) => transaction(pool, task),
      );
  return { client: request("anna"), coach: request("coach") };
}

test("Отзыв доступа во время загрузки продуктов отменяет ответ тренеру", async (t) => {
  const { client, coach } = await fixture(t);
  await client("share", { enabled: true });
  await assert.rejects(
    coach(
      "overview",
      {},
      {
        products: {
          resolve: async () => {
            await client("share", { enabled: false });
            await client("share", { enabled: true });
            return false;
          },
        },
      },
    ),
    { status: 403 },
  );
  assert.equal((await coach("overview")).shared, true);
});

test("Отмена привязки во время ответа FatSecret не восстанавливает токен", async (t) => {
  const { client } = await fixture(t);
  await client("begin", {}, { grant: async () => ({ key: "fixture" }) });
  await assert.rejects(
    client(
      "finish",
      {},
      {
        grant: async () => {
          await client("unlink");
          return { key: "stale" };
        },
      },
    ),
    { status: 409 },
  );
  assert.equal((await client("overview")).connected, false);
});

test("Счётчик воды суммирует одновременные записи и откатывает ошибочную", async (t) => {
  const { client } = await fixture(t);
  await Promise.all(
    [100, 250, 300].map((amount) => client("water", { amount })),
  );
  await assert.rejects(client("water", { amount: -700 }), { status: 400 });
  assert.equal((await client("overview")).water, 650);
});

test("Тренер не получает данные внешнего профиля после отзыва доступа", async (t) => {
  const { client, coach } = await fixture(t);
  await client("share", { enabled: true });
  await assert.rejects(
    coach(
      "sync",
      {},
      {
        run: async () => {
          await client("share", { enabled: false });
          return [{ name: "fixture" }];
        },
      },
    ),
    { status: 403 },
  );
});
