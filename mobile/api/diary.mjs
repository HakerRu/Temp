import { queries } from "./database.mjs";
import { check } from "./validation.mjs";
const values = (a, n) =>
  Array.isArray(a) &&
  a.length === n &&
  a.every((v) => Number.isFinite(v) && v >= 0 && v <= 100000);

export async function changeDiary(db, id, p) {
  const { rows, one } = queries(db);
  const { op, day } = p;
  const entry = p.id;
  switch (op) {
    case "goals":
      check(
        values(p.goals, 6) &&
          p.goals.every((x) => Number.isInteger(x) && x > 0),
        "Заполните все цели целыми числами больше нуля",
      );
      await rows(
        "update nutrition set goals=$2 where athlete=$1",
        id,
        JSON.stringify(p.goals),
      );
      break;
    case "share":
      check(typeof p.enabled === "boolean");
      await rows(
        "update nutrition set shared=$2, access_version=access_version+1 where athlete=$1",
        id,
        p.enabled,
      );
      break;
    case "water":
    case "steps": {
      check(
        Number.isInteger(p.amount) && Math.abs(p.amount) <= 100000,
        "Проверьте количество",
      );
      const key = op === "water" ? "water" : "steps";
      const result = await one(
        `insert into counters(athlete,day,${key}) values ($1,$2,$3) on conflict(athlete,day) do update set ${key}=${key === "water" ? "counters.water+" : ""}excluded.${key} returning ${key}`,
        id,
        day,
        p.amount,
      );
      check(
        result[key] >= 0 && result[key] <= (key === "water" ? 20000 : 100000),
        "Проверьте количество",
      );
      break;
    }
    case "portion": {
      const args = [id, day, p.meal, p.food, p.serving, p.qty];
      if (entry)
        check(
          await one(
            "update diary set meal=$3, serving_id=$5,units=$6 where athlete=$1 and day=$2 and food_id=$4 and id::text=$7 returning id",
            ...args,
            entry,
          ),
          "Запись не найдена",
        );
      else
        await rows(
          "insert into diary(athlete,day,meal,name,macros,grams,food_id,serving_id,units) values($1,$2,$3,'','null',0,$4,$5,$6)",
          ...args,
        );
      break;
    }
    case "save":
    case "template": {
      check(
        typeof p.name === "string" &&
          p.name.trim() &&
          p.name.length <= 100 &&
          values(p.m, 4) &&
          Number.isFinite(p.grams) &&
          p.grams > 0 &&
          p.grams <= 10000 &&
          Number.isInteger(p.meal) &&
          p.meal >= 0 &&
          p.meal <= 3,
        "Проверьте название, вес и КБЖУ",
      );
      const args = [
        id,
        op === "template" ? null : day,
        p.meal,
        p.name.trim(),
        JSON.stringify(p.m),
        p.grams,
      ];
      if (entry)
        check(
          await one(
            "update diary set meal=$3,name=$4,macros=$5,grams=$6 where athlete=$1 and day is not distinct from $2::date and food_id is null and id::text=$7 returning id",
            ...args,
            entry,
          ),
          "Запись не найдена",
        );
      else
        await rows(
          "insert into diary(athlete,day,meal,name,macros,grams) values($1,$2,$3,$4,$5,$6)",
          ...args,
        );
      break;
    }
    case "remove":
    case "favorite":
      check(
        await one(
          (op === "remove"
            ? "delete from diary"
            : "update diary set favorite=not favorite") +
            " where athlete=$1 and id::text=$2 returning id",
          id,
          entry,
        ),
        "Запись не найдена",
      );
      break;
    case "copy":
      check(
        !(await one(
          "select id from diary where athlete=$1 and day=$2",
          id,
          day,
        )),
        "Копирование доступно в пустой день",
      );
      check(
        await one(
          "insert into diary(athlete,day,meal,name,macros,grams,food_id,serving_id,units) select athlete,$2::date,meal,name,macros,grams,food_id,serving_id,units from diary where athlete=$1 and day=$2::date-1 returning id",
          id,
          day,
        ),
        "Вчера записей не было",
      );
      break;
    case "unlink":
      await rows(
        "update nutrition set pending=null,linked=null,access_version=access_version+1 where athlete=$1",
        id,
      );
      break;
    default:
      check(false, "Неизвестное действие");
  }
}

export async function readDiary(db, { id, coach }, day) {
  const { rows, one } = queries(db);
  const refs = "food_id food, serving_id serving,units::float qty";
  const fields =
    "id, meal, name, macros m, grams::float grams, favorite," + refs;
  const prefs = await one(
    "select goals,shared,linked is not null connected from nutrition where athlete=$1",
    id,
  );
  const items = await rows(
    `select ${fields} from diary where athlete=$1 and day=$2 order by created`,
    id,
    day,
  );
  const counters = await one(
    "select water,steps from counters where athlete=$1 and day=$2",
    id,
    day,
  );
  const month = await rows(
    `select day::text,macros m,${refs} from diary where athlete=$1 and day>=date_trunc('month',$2::date::timestamp) and day<date_trunc('month',$2::date::timestamp)+interval '1 month' order by day`,
    id,
    day,
  );
  const library = coach
    ? []
    : await rows(
        `select distinct on(food_id,lower(name)) ${fields},day::text,count(*) over(partition by food_id,lower(name))::int uses from diary where athlete=$1 and day is not null order by food_id,lower(name),favorite desc,day desc,created desc`,
        id,
      );
  const templates = coach
    ? []
    : await rows(
        `select ${fields} from diary where athlete=$1 and day is null order by created desc`,
        id,
      );
  return {
    ...prefs,
    water: counters?.water ?? 0,
    steps: counters?.steps ?? 0,
    items,
    month,
    library,
    templates,
  };
}
