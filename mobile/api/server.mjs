import { openDatabase, transaction } from "./database.mjs";
import { config } from "./config.mjs";
import { parseEnv } from "node:util";
import { translate } from "./translate.mjs";
import { action } from "./actions.mjs";
import { mobileServer, pairingCodes } from "./http.mjs";
import { readFileSync, existsSync } from "node:fs";
import { isIPv4 } from "node:net";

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
const host = process.env.TEMP_BIND || "127.0.0.1";
const { apiPort: port } = config();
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
const pool = await openDatabase();

function execute(login, payload) {
  const write = (task) => transaction(pool, task);
  if (payload.section === "nutrition")
    return nutrition(pool, login, payload, fatSecret(), write);
  return write((db) => action(db, login, payload));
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
