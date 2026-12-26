import { action, check } from "./actions.mjs";
import { createServer } from "node:http";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { resolve } from "node:path";
const pool = new pg.Pool({
  host: resolve(".data"),
  user: "temp",
  database: "postgres",
  port: 55572,
});
await pool.query(readFileSync("api/schema.sql", "utf8"));
if (!existsSync(".data/keys"))
  writeFileSync(
    ".data/keys",
    JSON.stringify({ anna: randomUUID(), coach: randomUUID() }),
    { mode: 0o600 },
  );
const keys = JSON.parse(readFileSync(".data/keys"));
writeFileSync(
  ".env.local",
  `EXPO_PUBLIC_ANNA=${keys.anna}\nEXPO_PUBLIC_COACH=${keys.coach}\n`,
  { mode: 0o600 },
);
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
    const payload = JSON.parse(raw);
    db = await pool.connect();
    await db.query("begin");
    const data = await action(db, login, payload);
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
}).listen(4377, "127.0.0.1");
