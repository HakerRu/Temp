import assert from "node:assert/strict";
export async function coachFlow({ p, click, visible, by, shot }) {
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
  console.log("PASS: запрос, корректировка плана, ответ и смена роли");
}
