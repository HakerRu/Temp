// Run against Metro on localhost. No requests reach the demo API or FatSecret.
// Every write goes into a separate transaction, even if a test is interrupted.
import { cycleFlow } from "./cycle-flow.mjs";
import { chromium } from "playwright-core";
import { resolve } from "node:path";
import { config } from "../api/config.mjs";
import { coachFlow } from "./coach-flow.mjs";
import { mkdirSync, readFileSync } from "node:fs";
import { localDatabase } from "../api/local-db.mjs";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import pg from "pg";
import { nutrition } from "../api/nutrition.mjs";
import { action } from "../api/actions.mjs";
import { provider } from "../api/fatsecret.mjs";
import { once } from "node:events";
import { mobileServer } from "../api/http.mjs";
const db = new pg.Client(localDatabase());
const fs = provider(
  { FATSECRET_CLIENT_ID: "test", FATSECRET_CLIENT_SECRET: "fixture" },
  async (url, params) => {
    if (url.endsWith("/token"))
      return Response.json({ access_token: "test", expires_in: 3600 });
    if (params.body.get("method") === "foods.search") {
      assert.equal(params.body.get("search_expression"), "apple");
      return Response.json({
        foods: { food: { food_id: "1", food_name: "Apple" } },
      });
    }
    return Response.json({
      food: {
        food_name: "Apple",
        servings: {
          serving: [
            {
              serving_id: "11",
              serving_description: "100 g",
              calories: "54",
              protein: "1",
              carbohydrate: "11",
              fat: "0.3",
            },
          ],
        },
      },
    });
  },
);
const browser = await chromium.launch();
const p = await browser.newPage({
  viewport: { width: 393, height: 852 },
  deviceScaleFactor: 2,
});
const errors = [];
p.on("pageerror", (err) => errors.push(err.message));
p.setDefaultTimeout(25000);
const api = mobileServer({
  host: "127.0.0.1",
  execute: (login, body) =>
    body.section === "nutrition"
      ? nutrition(db, login, body, fs, (task) => task(db))
      : action(db, login, body),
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
  const close = async () => {
    await p.getByLabel("Закрыть").click();
    await p.getByLabel("Закрыть").waitFor({ state: "hidden" });
  };
  const switchTo = async (role) => {
    await click(role === "coach" ? /Стать тренером/ : /Стать клиенткой/);
    await visible(role === "coach" ? "Карточка клиента" : "Сегодня");
    await click("Питание");
  };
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
  await p.goto("http://localhost:" + config().metroPort);
  await visible("Сегодня");
  await visible("+ 250 мл");
  await shot("today");
  await cycleFlow({ db, p, click, visible, fill, shot });
  await coachFlow({ p, click, visible, by, shot });
  await click("Расписание");
  await click("+ 250 мл");
  await visible(/0[,.]25 .*л/);
  await click(/Обновить ›/);
  await fill("Шагов за сегодня", "4876");
  await click("Сохранить");
  await visible(/4.876.*8.000/);
  await click("Питание");
  await p.getByLabel("Предыдущий день").click();
  await by(/Сегодня ·/).waitFor({ state: "hidden" });
  await click("＋ Добавить еду");
  await click("Ввести КБЖУ вручную");
  for (const [k, v] of Object.entries({
    Название: "Овсянка",
    Ккал: "340",
    Белки: "12",
    Жиры: "8",
    Углеводы: "55",
  }))
    await fill(k, v);
  await click("Сохранить");
  await visible("Овсянка");
  await p.getByLabel("Следующий день").click();
  await visible(/Сегодня ·/);
  await click("Скопировать вчерашний рацион");
  await click("Скопировать из ТЕМПа");
  await click("Овсянка");
  await click("В блюда без записи в дневник");
  await click("＋ Добавить еду");
  for (const name of ["Недавние", "Частые", "Блюда"]) {
    if (name === "Частые") await p.getByLabel("Другие разделы").click();
    await click(name);
    await visible("100 г · 340 ккал");
  }
  await close();
  console.log("PASS: вчерашний рацион, недавние и частые продукты, блюда");
  await click("Овсянка");
  await fill("Вес порции, г", "200");
  await click("Пересчитать КБЖУ по весу");
  await click("Сохранить");
  await visible("680 ккал");
  await click(/История ↗/);
  await visible(/В среднем (510|680)/);
  await close();
  await click("Овсянка");
  await click("В избранное");
  await click("＋ Добавить еду");
  await click("Избранное");
  await visible("200 г · 680 ккал");
  await close();
  console.log("PASS: вода, шаги, добавление, пересчёт, история, избранное");
  await click("＋ Добавить еду");
  await click("FatSecret");
  await p.getByPlaceholder(/Продукт в FatSecret/).fill("яблоко");
  await p.getByLabel("Найти").click();
  await click("Яблоко");
  await visible("100 г");
  await p.getByLabel("К результатам").click();
  await click("Яблоко");
  await p.getByLabel("Увеличить", { exact: true }).click();
  await visible("81");
  await fill("Количество порций", "2");
  await click("Сохранить в ТЕМП");
  await visible("108 ккал");
  await visible("788 ккал");
  await p
    .getByText("Питание", { exact: true })
    .first()
    .scrollIntoViewIfNeeded();
  await shot("nutrition");
  await switchTo("coach");
  await visible("Клиентка не открыла доступ к питанию");
  await switchTo("client");
  await click("Доступ тренера · закрыт");
  await click("Разрешить доступ");
  await visible("Доступ тренера · открыт");
  await switchTo("coach");
  await visible("Овсянка");
  await shot("coach-nutrition");
  assert.equal(await by("＋ Добавить еду").count(), 0);
  await click("Назначить цели");
  await fill("Ккал", "2450");
  await click("Сохранить цели");
  await visible(/из 2.450 ккал/);
  await switchTo("client");
  await visible(/из 2.450 ккал/);
  await click("Доступ тренера · открыт");
  await click("Закрыть доступ");
  await visible("Доступ тренера · закрыт");
  await click("Овсянка");
  await click("Удалить");
  await click("Подтвердить удаление");
  await by("Овсянка").waitFor({ state: "hidden" });
  await switchTo("coach");
  await visible("Клиентка не открыла доступ к питанию");
  assert.deepEqual(errors, []);
  console.log(
    "PASS: каталог с тестовым ответом, порции, роли, цели, отзыв доступа, удаление",
  );
} catch (e) {
  console.error((await p.locator("body").innerText()).slice(-800));
  throw e;
} finally {
  api.close();
  await browser.close();
  await db.query("rollback");
  await db.end();
}
