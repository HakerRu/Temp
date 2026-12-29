import { chromium } from "playwright-core";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import assert from "node:assert/strict";
import pg from "pg";
import { action } from "../api/actions.mjs";
import { mobileServer } from "../api/http.mjs";
import { cycleFlow } from "./cycle-flow.mjs";

// Requests always go to the test process and the transaction is rolled back.
const db = new pg.Client({
  host: resolve(".data"),
  database: "postgres",
  port: 55572,
  user: "temp",
});
const browser = await chromium.launch();
const p = await browser.newPage({
  viewport: { width: 393, height: 852 },
  deviceScaleFactor: 2,
});
const errors = [];
p.on("pageerror", (err) => errors.push(err.message));
p.setDefaultTimeout(10500);
const api = mobileServer({
  host: "127.0.0.1",
  execute: (login, body) => action(db, login, body),
});
try {
  await db.connect();
  const schema = "ui_" + randomUUID().replaceAll("-", "");
  await db.query(
    "begin; create schema " + schema + "; set local search_path=" + schema,
  );
  await db.query(readFileSync("api/schema.sql", "utf8"));
  api.listen(0, "127.0.0.1");
  await once(api, "listening");
  await p.route("**/mobile", async (route) => {
    const response = await route.fetch({
      url: "http://127.0.0.1:" + api.address().port + "/mobile",
    });
    await route.fulfill({ response });
  });
  const by = (t) => p.getByText(t, { exact: true }).last();
  const click = (t) => by(t).click();
  const visible = (t) => by(t).waitFor();
  const fill = (k, v) => p.getByLabel(k, { exact: true }).fill(v);
  const shot = async (name) => {
    if (process.env.CYCLE_PREVIEW !== "1") return;
    const folder = resolve("../design/menstrual/app");
    mkdirSync(folder, { recursive: true });
    await p.evaluate(() => document.fonts.ready);
    await p.mouse.move(1, 1);
    await p.screenshot({
      path: resolve(folder, name + ".png"),
      animations: "disabled",
    });
  };
  const port = process.env.METRO_PORT || "8083";
  await p.goto("http://localhost:" + port);
  await cycleFlow({ db, p, click, visible, fill, shot });
  await click("Попросить снизить нагрузку");
  await visible("Отправить запрос");
  await click("Отправить запрос");
  await visible("Запрос отправлен");
  await click(/Стать тренером/);
  await visible("Запрос от Анны");
  assert.equal(await by("Мой цикл").count(), 0);
  await shot("coach");
  await click("Изменить план");
  await visible("Сохранить и отправить");
  await p.getByRole("textbox").nth(0).fill("2");
  await p.getByRole("textbox").nth(2).fill("35");
  await shot("edit-workout");
  await click("Сохранить и отправить");
  await visible("План обновлён");
  await shot("coach-saved");
  await click("Написать Анне");
  await p
    .getByPlaceholder("Сообщение")
    .fill("Снизил вес в приседаниях до 35 кг и убрал один подход.");
  await click("Отправить");
  await visible(/Снизил вес/);
  await click(/Стать клиенткой/);
  await visible("План обновлён");
  await shot("accepted");
  await click("Посмотреть план");
  await visible("2 × 10 · 35 кг");
  await shot("updated-plan");
  await click("Сообщения");
  await visible(/Снизил вес/);
  await shot("reply");
  assert.deepEqual(errors, []);
  console.log("PASS: запрос, корректировка плана, ответ и смена роли");
} catch (error) {
  console.error((await p.locator("body").innerText()).slice(-550));
  throw error;
} finally {
  await browser.close();
  api.close();
  await db.query("rollback");
  await db.end();
}
