import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

export function config() {
  const local = existsSync(".env")
    ? parseEnv(readFileSync(".env", "utf8"))
    : {};
  const get = (name) => process.env[name] || local[name];
  function port(name, fallback) {
    const value = Number(get(name) || fallback);
    if (!Number.isInteger(value) || value < 1 || value > 65535)
      throw Error("Проверьте порт " + name + " в mobile/.env");
    return value;
  }
  return {
    apiPort: port("TEMP_PORT", 4377),
    metroPort: port("TEMP_METRO_PORT", 8081),
    pgBin: get("PG_BIN"),
  };
}
