import { readFileSync, existsSync, statSync } from "node:fs";
import pg from "pg";
import { resolve } from "node:path";

export async function openDatabase() {
  const profile = ".data/database.json";
  const configured = existsSync(profile);
  if (configured && statSync(profile).mode & 0o077)
    throw Error(
      "Закройте доступ к профилю командой chmod 600 .data/database.json",
    );
  const settings = configured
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
  if (configured) {
    const {
      rows: [role],
    } = await pool.query(
      `select rolsuper or rolcreaterole or rolcreatedb or rolreplication or rolbypassrls as privileged
       from pg_roles where rolname=current_user`,
    );
    if (!role || role.privileged) {
      await pool.end();
      throw Error(
        "Используйте отдельную роль PostgreSQL без прав администратора",
      );
    }
  }
  await pool.query(readFileSync("api/schema.sql", "utf8"));
  return pool;
}

export function queries(db) {
  const rows = async (sql, ...args) => (await db.query(sql, args)).rows;
  const one = async (...args) => (await rows(...args))[0];
  return { rows, one };
}

export async function transaction(pool, task) {
  const db = await pool.connect();
  let discard = false;
  try {
    await db.query("begin");
    const result = await task(db);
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
