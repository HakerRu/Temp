// Run against Metro on localhost. No requests reach the demo API or FatSecret.
// Every write goes into a separate transaction, even if a test is interrupted.
import { cycleFlow } from "./cycle-flow.mjs";
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import pg from "pg";
import { nutrition } from "../api/nutrition.mjs";
import { action } from "../api/actions.mjs";
import { provider } from "../api/fatsecret.mjs";
const keys = JSON.parse(readFileSync(".data/keys"));
const db = new pg.Client({
  host: resolve(".data"),
  database: "postgres",
  port: 55572,
  user: "temp",
});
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
const p = await browser.newPage({ viewport: { width: 393, height: 852 } });
const errors = [];
p.on("pageerror", (err) => errors.push(err.message));
p.setDefaultTimeout(7500);
try {
  await db.connect();
  const schema = "test_" + randomUUID().replaceAll("-", "");
  await db.query(
    "begin; create schema " + schema + "; set local search_path=" + schema,
  );
  await db.query(readFileSync("api/schema.sql", "utf8"));
  await p.route("**/mobile", async (route) => {
    const r = route.request();
    const login = Object.keys(keys).find(
      (k) => r.headers().authorization === "Bearer " + keys[k],
    );
    const headers = {
      "Access-Control-Allow-Origin": "http://localhost:8081",
      "Access-Control-Allow-Headers": "Content-Type,Authorization",
    };
    if (r.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    try {
      assert(login);
      const body = r.postDataJSON();
      const data =
        body.section === "nutrition"
          ? await nutrition(db, login, body, fs)
          : await action(db, login, body);
      await route.fulfill({ json: data, headers });
    } catch (e) {
      if (!e.status) errors.push(e.message);
      await route.fulfill({
        status: e.status || 500,
        headers,
        json: { error: e.message },
      });
    }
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
  await p.goto("http://localhost:8081");
  await cycleFlow({ db, p, click, visible, fill });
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
    Название: "QA-Овсянка",
    Ккал: "340",
    Белки: "12",
    Жиры: "8",
    Углеводы: "55",
  }))
    await fill(k, v);
  await click("Сохранить");
  await visible("QA-Овсянка");
  await p.getByLabel("Следующий день").click();
  await visible(/Сегодня ·/);
  await click("Скопировать вчерашний рацион");
  await click("Скопировать из ТЕМПа");
  await click("QA-Овсянка");
  await click("В блюда без записи в дневник");
  await click("＋ Добавить еду");
  for (const name of ["Недавние", "Частые", "Блюда"]) {
    if (name === "Частые") await p.getByLabel("Другие разделы").click();
    await click(name);
    await visible("100 г · 340 ккал");
  }
  await close();
  console.log("PASS: вчерашний рацион, недавние и частые продукты, блюда");
  await click("QA-Овсянка");
  await fill("Вес порции, г", "200");
  await click("Пересчитать КБЖУ по весу");
  await click("Сохранить");
  await visible("680 ккал");
  await click(/История ↗/);
  await visible(/В среднем (510|680)/);
  await close();
  await click("QA-Овсянка");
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
  await switchTo("coach");
  await visible("Клиентка не открыла доступ к питанию");
  await switchTo("client");
  await click("Доступ тренера · закрыт");
  await click("Разрешить доступ");
  await visible("Доступ тренера · открыт");
  await switchTo("coach");
  await visible("QA-Овсянка");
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
  await click("QA-Овсянка");
  await click("Удалить");
  await click("Подтвердить удаление");
  await by("QA-Овсянка").waitFor({ state: "hidden" });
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
  await browser.close();
  await db.query("rollback");
  await db.end();
}
