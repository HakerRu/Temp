import { shift, shortDate, label } from "../cycle.ts";
import assert from "node:assert/strict";
export async function cycleFlow({ db, p, click, visible, fill }) {
  const today = (await db.query("select current_date::text as today")).rows[0]
    .today;
  const start = shift(today, -26);
  const finish = shift(start, 4);
  const choose = async (d) => {
    if (!(await p.getByLabel(label(d), { exact: true }).count()))
      await p
        .getByLabel(d === finish ? "Вперёд на месяц" : "Назад на месяц")
        .click();
    await p.getByLabel(label(d), { exact: true }).click();
  };
  await click("Мой цикл");
  await click("Настроить цикл");
  await click("Начать отслеживание");
  await visible("Укажите число дней от начала до начала.");
  await fill("Длина цикла в днях", "28");
  await click("Начало");
  await choose(start);
  await choose(finish);
  if (process.env.CYCLE_PREVIEW)
    await p.screenshot({ path: "../artifacts/temp-cycle/actual-setup.png" });
  await click("Начать отслеживание");
  await visible("Следующие месячные ≈ " + shortDate(shift(start, 28)));
  if (process.env.CYCLE_PREVIEW)
    await p.screenshot({ path: "../artifacts/temp-cycle/actual-cycle.png" });
  await click("Предложить силовую");
  assert.match(await p.getByPlaceholder("Сообщение").inputValue(), /силовую/);
  await click("Мой цикл");
  await p.getByLabel("Настройки", { exact: true }).click();
  await click("Длина цикла и напоминания");
  await fill("Длина цикла в днях", "30");
  await p.getByLabel("Напомнить за день").click();
  await click("Сохранить настройки");
  await visible("Следующие месячные ≈ " + shortDate(shift(start, 30)));
  const state = (await db.query("select cycle_days,remind from tracking"))
    .rows[0];
  assert.deepEqual(state, { cycle_days: 30, remind: false });
  assert.equal((await db.query("select * from messages")).rowCount, 0);
  await p.getByLabel("Настройки", { exact: true }).click();
  await click("Длина цикла и напоминания");
  await fill("Длина цикла в днях", "27");
  await click("Сохранить настройки");
  await visible("Завтра могут начаться месячные");
  await click("Попросить снизить нагрузку");
  await visible("Отправить запрос");
  assert.equal((await db.query("select * from adjustments")).rowCount, 0);
  await click("Мой цикл");
  await p.getByLabel("Настройки", { exact: true }).click();
  await click("Удалить всю историю");
  await click("Подтвердить удаление");
  await visible("Настроить цикл");
  await click("Настроить цикл");
  await fill("Длина цикла в днях", "29");
  await click("Начало");
  await choose(today);
  await click("Ещё идут");
  await click("Начать отслеживание");
  await visible("Месячные закончились");
  await click("Месячные закончились");
  await click("Сохранить");
  await visible("Начались месячные");
  await click("Расписание");
  console.log(
    "PASS: анкета, исправление ввода, даты, прогноз, настройки, черновик, очистка и завершение",
  );
}
