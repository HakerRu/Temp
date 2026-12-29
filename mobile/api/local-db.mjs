import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Tests always use the private development cluster, never the desktop profile.
export const localPort = 55572;
export function localDatabase() {
  const address =
    process.platform === "win32"
      ? {
          host: "127.0.0.1",
          password: readFileSync(".data/pg.pass", "utf8").trim(),
        }
      : { host: resolve(".data") };
  return { ...address, user: "temp", database: "postgres", port: localPort };
}

export async function localReady() {
  const { Client } = await import("pg");
  const db = new Client({ ...localDatabase(), connectionTimeoutMillis: 1000 });
  try {
    await db.connect();
    await db.query("select 1");
    return true;
  } catch {
    return false;
  } finally {
    await db.end().catch(() => {});
  }
}
