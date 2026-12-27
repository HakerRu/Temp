import test from "node:test";
import assert from "node:assert/strict";
import { language } from "./food-language.mjs";
import { provider } from "./fatsecret.mjs";

test("Русские запросы, словоформы и локальный перевод неизвестных названий", async () => {
  const calls = [];
  const l = language(async (direction, texts) => {
    calls.push([direction, texts]);
    return direction === "ru_en" ? ["pumpkin soup."] : ["тыквенный суп."];
  });
  assert.equal(await l.english("  БАНАНЫ "), "banana");
  assert.equal(await l.english("  грудка  куриная  "), "chicken breast");
  assert.equal(await l.english("Apple"), "Apple");
  assert.equal(await l.english("тыквенный суп"), "pumpkin soup");
  const results = await l.results([
    { food_name: "Pumpkin Soup", brand_name: "Market" },
    { food_name: "Pumpkin Soup" },
  ]);
  assert.equal(results[0].name, "Тыквенный суп");
  assert.equal(results[0].brand, "Market");
  assert.deepEqual(calls, [
    ["ru_en", ["тыквенный суп"]],
    ["en_ru", ["Pumpkin Soup"]],
  ]);
});

test("Порции, единицы, описание и точность БЖУ не зависят от модели", async () => {
  const l = language(() => assert.fail("Не нужен машинный перевод"));
  const names = [
    "100 g",
    "1/2 cup",
    '1 medium (7" to 7-7/8" long)',
    "1/2 medium (yield after cooking, bone removed)",
    "1 serving (98 g)",
    "1 oz",
  ];
  const ru = await l.russian(names);
  assert.deepEqual(names.map(ru), [
    "100 г",
    "1/2 чашки",
    "1 средняя порция",
    "1/2 средней порции (после приготовления, без костей)",
    "1 порция (98 г)",
    "1 унц.",
  ]);
  const [item] = await l.results([
    {
      food_id: "42",
      food_name: "Bananas",
      food_description:
        "Per 100g - Calories: 89kcal | Fat: 0.33g | Carbs: 22.84g | Protein: 1.09g",
    },
  ]);
  assert.deepEqual(item.preview, [89, 1.09, 0.33, 22.84]);
  assert.equal(item.info, "На 100 г · 89 ккал · Б 1,09 · Ж 0,33 · У 22,84");
  assert.equal(item.originalName, "Bananas");
});

test("Перевод применяется к поиску, избранному, истории, каталогу и внешнему дневнику", async () => {
  const calls = [];
  const fs = provider(
    { FATSECRET_CONSUMER_KEY: "demo", FATSECRET_SHARED_SECRET: "fixture" },
    async (_, request) => {
      calls.push(Object.fromEntries(request.body));
      const serving = {
        serving_description: "100 g",
        metric_serving_unit: "g",
        metric_serving_amount: "100",
        serving_id: "23",
        calories: "89",
        protein: "1.09",
        fat: "0.33",
        carbohydrate: "22.84",
      };
      const product = { food_name: "Bananas", food_id: "11" };
      return Response.json({
        foods: { food: product },
        food: { ...product, servings: { serving } },
        food_entries: {
          food_entry: {
            ...serving,
            food_entry_name: "Bananas",
            meal: "lunch",
            food_entry_id: "17",
            number_of_units: "1",
          },
        },
      });
    },
  );
  const linked = { key: "user", secret: "fixture" };
  const [item] = await fs.run({ op: "search", term: "банан" });
  assert.equal(calls[0].search_expression, "banana");
  assert.equal(item.name, "Бананы");
  for (const op of ["favorites", "frequent", "recent"])
    assert.equal((await fs.run({ op }, linked))[0].name, "Бананы");
  const [portion] = await fs.run({ op: "food", food: item.food });
  assert.equal(portion.name, "100 г");
  assert.equal(portion.grams, 100);
  assert.equal(portion.product, "Бананы");
  assert.equal(portion.serving, "23");
  const [entry] = await fs.run({ op: "sync", day: "2026-03-01" }, linked);
  assert.equal(entry.name, "Бананы");
  assert.equal(entry.originalName, "Bananas");
  assert.equal(entry.info, "100 г");
  assert.deepEqual(entry.m, portion.m);
});

test("При сбое модели или изменении чисел сохраняется исходное значение", async () => {
  const l = language(() => ["Молоко 3%"]);
  const ru = await l.russian(["Milk 2%", "Мой завтрак"]);
  assert.equal(ru("Milk 2%"), "Milk 2%");
  assert.equal(ru("Мой завтрак"), "Мой завтрак");
  await assert.rejects(language().english("неизвестное блюдо"), {
    status: 422,
  });
  await assert.rejects(language(() => ["milk 1%"]).english("молоко 2%"), {
    status: 422,
  });
});
