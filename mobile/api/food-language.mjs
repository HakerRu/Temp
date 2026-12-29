import { check } from "./validation.mjs";

// Common searches, ambiguous grocery terms and irregular plurals.
const foods = [
  ["банан", "banana", "бананы"],
  ["яблоко", "apple", "яблоки"],
  ["груша", "pear", "груши"],
  ["апельсин", "orange", "апельсины"],
  ["клубника", "strawberry"],
  ["виноград", "grapes"],
  ["персик", "peach", "персики"],
  ["черника", "blueberry"],
  ["авокадо", "avocado"],
  ["помидор", "tomato", "помидоры"],
  ["огурец", "cucumber", "огурцы"],
  ["морковь", "carrot", "морковь"],
  ["картофель", "potato", "картошка"],
  ["куриное бедро", "chicken thigh"],
  ["гранат", "pomegranate"],
  ["красная фасоль", "red beans"],
  ["фасоль", "beans"],
  ["лосось на гриле", "grilled salmon"],
  ["гречка", "buckwheat", "гречневая крупа"],
  ["рис", "rice"],
  ["бурый рис", "brown rice"],
  ["белый рис", "white rice"],
  ["варёный рис", "cooked rice", "рис варёный"],
  ["овсянка", "oatmeal", "овсяная каша"],
  ["овсяные хлопья", "rolled oats"],
  ["хлеб", "bread"],
  ["творог", "cottage cheese"],
  ["молоко", "milk"],
  ["сыр", "cheese"],
  ["сметана", "sour cream"],
  ["йогурт", "yogurt"],
  ["греческий йогурт", "greek yogurt"],
  ["кефир", "kefir"],
  ["яйцо", "egg", "яйца", "яйцо куриное", "куриное яйцо"],
  ["варёное яйцо", "boiled egg", "яйцо варёное"],
  ["жареное яйцо", "fried egg", "яичница"],
  ["курица", "chicken", "куриное мясо"],
  [
    "куриная грудка",
    "chicken breast",
    "грудка куриная",
    "куриное филе",
    "филе курицы",
  ],
  ["куриная грудка без кожи", "skinless chicken breast"],
  ["куриная грудка без костей и кожи", "boneless skinless chicken breast"],
  ["индейка", "turkey"],
  ["говядина", "beef"],
  ["свинина", "pork"],
  ["лосось", "salmon"],
  ["тунец", "tuna"],
  ["рыба", "fish"],
  ["креветки", "shrimp"],
  ["кофе", "coffee"],
  ["чай", "tea"],
  ["вода", "water"],
  ["сахар", "sugar"],
  ["мёд", "honey"],
  ["сливочное масло", "butter"],
  ["оливковое масло", "olive oil"],
  ["арахисовая паста", "peanut butter"],
  ["орехи", "nuts"],
  ["протеин", "protein powder"],
  ["сывороточный протеин", "whey protein"],
  ["пицца", "pizza"],
  ["макароны", "pasta"],
  ["борщ", "borscht"],
  ["шоколад", "chocolate"],
  ["мороженое", "ice cream"],
];
const key = (s) =>
  s.trim().toLowerCase().replaceAll("ё", "е").replace(/\s+/g, " ");
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const ru = new Map(),
  en = new Map();
for (const [name, english, ...aliases] of foods) {
  for (const word of [name, ...aliases]) en.set(key(word), english);
  ru.set(english, capitalize(name));
}
for (const [singular, plural, translation] of [
  ["banana", "bananas", "Бананы"],
  ["apple", "apples", "Яблоки"],
  ["pear", "pears", "Груши"],
  ["orange", "oranges", "Апельсины"],
  ["egg", "eggs", "Яйца"],
  ["potato", "potatoes", "Картофель"],
  ["tomato", "tomatoes", "Помидоры"],
  ["cucumber", "cucumbers", "Огурцы"],
  ["chicken breast", "chicken breasts", "Куриные грудки"],
  ["strawberry", "strawberries", "Клубника"],
  ["blueberry", "blueberries", "Черника"],
]) {
  ru.set(plural, translation);
  if (!en.has(key(translation))) en.set(key(translation), singular);
}
for (const [k, v] of Object.entries({
  "chicken noodle soup": "Куриный суп с лапшой",
  "potatoes (flesh, with salt, boiled)":
    "Картофель, варёный с солью без кожуры",
  "cooked potatoes (fat added in cooking)":
    "Варёный картофель с добавлением жира",
  "cooked potatoes (fat not added in cooking)":
    "Варёный картофель без добавления жира",
  "cooked salmon": "Приготовленный лосось",
  "red kidney beans": "Красная фасоль",
  "red kidney beans (with salt, cooked, boiled)":
    "Красная фасоль, варёная с солью",
  "bananas (large)": "Бананы крупные",
  "baby banana": "Банан мини",
  "mini banana": "Мини-банан",
  "mini bananas": "Мини-бананы",
  "organic bananas": "Органические бананы",
  "organic banana": "Органический банан",
  "banana chips": "Банановые чипсы",
  "banana bread": "Банановый хлеб",
  "banana blossom": "Цветок банана",
  "banana nut muffins": "Банановые маффины с орехами",
  "banana juice": "Банановый сок",
  "protein banana bread": "Протеиновый банановый хлеб",
  "frozen strawberries & bananas": "Замороженные клубника и бананы",
  "chinese banana": "Китайский банан",
  "buckwheat groats (cooked, roasted)": "Гречневая крупа (обжаренная, варёная)",
  "boneless skinless chicken breasts": "Куриные грудки без костей и кожи",
  "roasted broiled or baked chicken breast":
    "Запечённая или жареная куриная грудка",
  "roasted broiled or baked chicken breast (skin not eaten)":
    "Запечённая или жареная куриная грудка без кожи",
}))
  ru.set(k, v);

const measures = {
  g: "г",
  gram: "г",
  grams: "г",
  kg: "кг",
  ml: "мл",
  l: "л",
  oz: "унц.",
  "fl oz": "жидк. унц.",
  cup: "чашка",
  cups: "чашки",
  serving: "порция",
  servings: "порции",
  slice: "ломтик",
  piece: "шт.",
  pieces: "шт.",
  tsp: "ч. л.",
  tbsp: "ст. л.",
  tablespoon: "ст. л.",
  teaspoon: "ч. л.",
  large: "крупная",
  medium: "средняя",
  small: "маленькая",
  "extra large": "очень крупная",
  "extra small": "очень маленькая",
  jumbo: "макси",
  container: "упаковка",
  bottle: "бутылка",
  can: "банка",
};
const notes = {
  "yield after cooking": "вес после приготовления",
  "yield after cooking, bone removed": "после приготовления, без костей",
  "yield after bone removed": "вес без костей",
  "yield after cooking, bones removed": "после приготовления, без костей",
  "bone removed": "без костей",
  cooked: "после приготовления",
  raw: "сырой продукт",
  diced: "кубиками",
  sliced: "ломтиками",
  chopped: "измельчённый продукт",
};
Object.assign(measures, {
  potato: "картофелина",
  "baby banana": "мини-банан",
  banana: "банан",
  "medium banana": "средний банан",
  "oz boneless": "унц. без костей",
  "oz boneless, cooked": "унц. готового мяса без костей",
  "oz raw": "унц. сырого продукта",
  "oz, with bone cooked": "унц. готового продукта с костью",
  "oz, with bone": "унц. с костью",
  "cup cooked, diced": "чашка готового продукта кубиками",
  "cup diced": "чашка кубиками",
  "cup chopped": "чашка измельчённого продукта",
  "cup sliced": "чашка ломтиками",
  "cup flaked": "чашка хлопьев",
  "cup cooked": "чашка готового продукта",
  "cup dry": "чашка сухого продукта",
  fillet: "филе",
  "medium salmon steak": "средний стейк лосося",
  whole: "шт. целиком",
});
function measure(text) {
  if (!text) return "";
  const parts = key(text).match(
    /^([0-9]+(?:[.,][0-9]+)?(?: [0-9]+)?(?:\/[0-9]+)?)\s*([a-z][a-z ,]*?)(?:\s*\(([^()]*)\))?$/,
  );
  if (!parts) return;
  const [, amount, unit, extra] = parts;
  if (!Object.hasOwn(measures, unit)) return;
  let label = measures[unit];
  if (amount.includes("/")) {
    if (unit === "cup") label = "чашки";
    else if (unit === "serving") label = "порции";
    else if (["small", "medium", "large"].includes(unit))
      label =
        { small: "маленькой", medium: "средней", large: "крупной" }[unit] +
        " порции";
  } else if (
    ["small", "medium", "large", "extra small", "extra large"].includes(unit)
  )
    label += " порция";
  const base = amount.replace(".", ",") + " " + label;
  if (!extra || extra.includes('"')) return base;
  const detail = Object.hasOwn(notes, extra) ? notes[extra] : measure(extra);
  return detail ? base + " (" + detail + ")" : undefined;
}
const digits = (s) => s.match(/\d+/g)?.join("|") ?? "";
const decimal = (n) => String(n).replace(".", ",");
function nutritionLabel(info) {
  const m = info?.match(
    /^Per (.+?) - Calories:\s*([\d.]+)kcal\s*\|\s*Fat:\s*([\d.]+)g\s*\|\s*Carbs:\s*([\d.]+)g\s*\|\s*Protein:\s*([\d.]+)g/i,
  );
  if (!m) return;
  const macros = [m[2], m[5], m[3], m[4]].map(Number);
  if (!macros.every(Number.isFinite)) return;
  return { basis: m[1], macros };
}

export function language(translate = () => null) {
  async function english(term) {
    term = term.trim();
    if (!/[а-яё]/i.test(term)) return term;
    const value =
      en.get(key(term)) ||
      (await translate("ru_en", [term]))?.[0]?.trim().replace(/\.$/, "");
    check(
      value &&
        /[a-z]/i.test(value) &&
        !/[а-яё]/i.test(value) &&
        digits(term) === digits(value),
      "Не удалось перевести запрос. Попробуйте другое название или введите его по-английски.",
      422,
    );
    return value;
  }
  async function russian(texts) {
    const labels = new Map();
    const unknown = new Set();
    for (const text of texts) {
      if (!text) continue;
      const known = ru.get(key(text)) || measure(text);
      if (known) labels.set(text, known);
      else if (/[a-z]/i.test(text) && !/[а-яё]/i.test(text)) unknown.add(text);
    }
    const input = [...unknown];
    if (input.length) {
      const translated = await translate("en_ru", input);
      input.forEach((text, i) => {
        const value = translated?.[i]?.trim().replace(/\.$/, "");
        if (value && /[а-яё]/i.test(value) && digits(text) === digits(value))
          labels.set(
            text,
            capitalize(value)
              .replace(/суп из куриной лапши/gi, "Куриный суп с лапшой")
              .replace(/\(кан\)/gi, "(банка)")
              .replace(/жир, добавленный в кулинарию/gi, "с добавлением жира")
              .replace(
                /жир не добавляется в кулинарию/gi,
                "без добавления жира",
              ),
          );
      });
    }
    return (text) => labels.get(text) ?? text;
  }
  async function results(items) {
    const details = items.map((x) => nutritionLabel(x.food_description));
    const local = await russian(
      items.flatMap((x, i) => [
        x.food_name,
        details[i]?.basis ?? x.food_description,
      ]),
    );
    return items.map((x, i) => {
      const data = details[i],
        basis = local(data?.basis),
        m = data?.macros;
      const info = m
        ? "На " +
          basis +
          " · " +
          decimal(m[0]) +
          " ккал · Б " +
          decimal(m[1]) +
          " · Ж " +
          decimal(m[2]) +
          " · У " +
          decimal(m[3])
        : local(x.food_description);
      return {
        food: x.food_id,
        name: local(x.food_name),
        originalName: x.food_name,
        brand: x.brand_name,
        basis,
        preview: m,
        info: info || x.brand_name,
      };
    });
  }
  return { english, russian, results };
}
