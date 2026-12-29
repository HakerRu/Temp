import { openDatabase, transaction } from "./database.mjs";
import { action } from "./actions.mjs";
import { mobileServer, pairingCodes } from "./http.mjs";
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
const pool = await openDatabase();

function execute(login, payload) {
  return transaction(pool, (db) => action(db, login, payload));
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
