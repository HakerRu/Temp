import { action } from "./actions.mjs";
import { mobileServer, pairingCodes } from "./http.mjs";
import { readFileSync, existsSync, statSync } from "node:fs";
import pg from "pg";
import { resolve } from "node:path";
import { isIPv4 } from "node:net";

const host = process.env.TEMP_BIND || "127.0.0.1";
const port = Number(process.env.TEMP_PORT || 4378);
if (
  !isIPv4(host) ||
  !(
    host === "127.0.0.1" ||
    /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host)
  )
)
  throw Error("Укажите частный IPv4 или 127.0.0.1");
const codes = host === "127.0.0.1" ? null : pairingCodes();
if (codes && !process.stdout.isTTY)
  throw Error("Запускайте режим Wi-Fi в интерактивном терминале");
const profile = ".data/database.json";
if (existsSync(profile) && statSync(profile).mode & 0o077)
  throw Error(
    "Закройте доступ к профилю командой chmod 600 .data/database.json",
  );
const settings = existsSync(profile)
  ? JSON.parse(readFileSync(profile, "utf8"))
  : {
      host: resolve(".data"),
      user: "temp",
      database: "postgres",
      port: 55572,
    };
const pool = new pg.Pool({
  ...settings,
  connectionTimeoutMillis: 5000,
  statement_timeout: 5000,
  idle_in_transaction_session_timeout: 10000,
});
pool.on("error", () => console.error("Потеряно подключение к базе"));
await pool.query(readFileSync("api/schema.sql", "utf8"));
async function execute(login, payload) {
  const db = await pool.connect();
  let discard = false;
  try {
    await db.query("begin");
    const result = await action(db, login, payload);
    await db.query("commit");
    return result;
  } catch (error) {
    try {
      await db.query("rollback");
    } catch {
      discard = true;
    }
    throw error;
  } finally {
    db.release(discard);
  }
}
mobileServer({ host, execute, codes }).listen(port, host, () => {
  console.log("ТЕМП · API запущен на " + host + ":" + port);
  if (codes)
    console.log(
      "Коды до перезапуска API. Клиентка " +
        codes.anna +
        " · Тренер " +
        codes.coach,
    );
});
