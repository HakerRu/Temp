import { catalog } from "./catalog.mjs";
import { language } from "./food-language.mjs";
import OAuth from "oauth-1.0a";
import { createHmac } from "node:crypto";
import { check } from "./validation.mjs";
const auth = "https://authentication.fatsecret.com/oauth/";
const rest = "https://platform.fatsecret.com/rest/server.api";
const meals = ["breakfast", "lunch", "dinner", "other"];
const array = (x) => (x ? [x].flat() : []);
const macros = (x) =>
  [x.calories, x.protein, x.fat, x.carbohydrate].map((v) => Number(v) || 0);
const number = (v) => {
  check(/^\d{1,20}$/.test(String(v)));
  return String(v);
};
const units = (v) => {
  check(Number.isFinite(v) && v > 0 && v <= 10000);
  return String(v);
};
export function provider(env = process.env, send = fetch, translate) {
  const local = language(translate);
  const {
    FATSECRET_CLIENT_ID: id,
    FATSECRET_CLIENT_SECRET: secret,
    FATSECRET_CONSUMER_KEY: key,
    FATSECRET_SHARED_SECRET: shared,
  } = env;
  const oauth =
    key &&
    shared &&
    new OAuth({
      consumer: { key, secret: shared },
      signature_method: "HMAC-SHA1",
      hash_function: (s, k) => createHmac("sha1", k).update(s).digest("base64"),
    });
  const status = { catalog: !!oauth || !!(id && secret), oauth: !!oauth };
  let token,
    expiry = 0;
  async function sendRequest(url, data, authorization, method = "POST") {
    let res;
    try {
      const form = new URLSearchParams(data);
      res = await send(method === "GET" ? url + "?" + form : url, {
        method,
        redirect: "error",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          ...(authorization ? { Authorization: authorization } : {}),
        },
        body: method === "POST" ? form : undefined,
        signal: AbortSignal.timeout(7000),
      });
    } catch {
      check(
        false,
        "FatSecret недоступен. Обновите дневник перед повтором.",
        502,
      );
    }
    check(res.ok, "FatSecret отклонил запрос. Проверьте доступ и ключи.", 502);
    const raw = await res.text();
    let json;
    try {
      json = JSON.parse(raw);
    } catch {
      check(url.startsWith(auth), "Неверный ответ FatSecret", 502);
      json = Object.fromEntries(new URLSearchParams(raw));
    }
    check(
      String(json.error?.code) !== "21",
      "FatSecret отклонил IP сервера. Проверьте IP Restrictions в кабинете разработчика (код 21).",
      502,
    );
    check(
      !json.error,
      "Ошибка FatSecret · " + (json.error?.code || "проверьте доступ"),
      502,
    );
    return json;
  }
  function signed(url, data, credentials) {
    check(oauth, "Для дневника нужны ключи OAuth 1.0 в mobile/.env");
    const method = url === auth + "access_token" ? "GET" : "POST";
    const params = oauth.authorize({ url, method, data }, credentials);
    return sendRequest(url, { ...data, ...params }, undefined, method);
  }
  async function grant(p, pending) {
    if (p.op === "finish")
      check(
        pending &&
          Date.now() - pending.at < 600000 &&
          typeof p.code === "string" &&
          p.code.trim(),
        "Начните привязку заново",
      );
    const r =
      p.op === "begin"
        ? await signed(auth + "request_token", { oauth_callback: "oob" })
        : await signed(
            auth + "access_token",
            { oauth_verifier: p.code.trim() },
            pending,
          );
    check(
      r.oauth_token && r.oauth_token_secret,
      "Не удалось получить разрешение FatSecret",
      502,
    );
    return { key: r.oauth_token, secret: r.oauth_token_secret, at: Date.now() };
  }
  async function api(method, params, linked) {
    const data = { method, format: "json", ...params };
    // Public catalog reads use the application's credentials, never a member's token.
    if (method !== "foods.search" && method !== "food.get.v6") {
      check(linked, "Подключите FatSecret");
      return signed(rest, data, linked);
    }
    if (oauth) return signed(rest, data);
    check(status.catalog, "Добавьте Client ID и Secret в mobile/.env");
    if (Date.now() > expiry) {
      const result = await sendRequest(
        "https://oauth.fatsecret.com/connect/token",
        { grant_type: "client_credentials", scope: "basic" },
        "Basic " + Buffer.from(id + ":" + secret).toString("base64"),
      );
      check(result.access_token, "Нет доступа к каталогу FatSecret", 502);
      token = result.access_token;
      expiry = Date.now() + 1000 * (result.expires_in - 60);
    }
    return sendRequest(rest, data, "Bearer " + token);
  }
  async function run(p, linked) {
    const date = String(Date.parse(p.day) / 86400000);
    const meal = meals[p.meal];
    if (!["search", "food"].includes(p.op))
      check(linked, "Подключите FatSecret");
    const call = async (m, a) => {
      const result = await api(m, a, linked);
      if (["write", "star", "erase", "copyRemote"].includes(p.op)) {
        const success =
          m === "food_entry.create"
            ? Number(result?.food_entry_id?.value) > 0
            : String(result?.success?.value) === "1";
        check(
          success,
          "FatSecret не подтвердил изменение. Обновите дневник.",
          502,
        );
      }
      return result;
    };
    switch (p.op) {
      case "search":
      case "recent":
      case "frequent":
      case "favorites": {
        const method = {
          search: "foods.search",
          recent: "foods.get_recently_eaten.v2",
          frequent: "foods.get_most_eaten.v2",
          favorites: "foods.get_favorites.v2",
        }[p.op];
        if (p.op === "search")
          check(
            typeof p.term === "string" && p.term.trim() && p.term.length <= 200,
            "Введите название продукта",
          );
        const r = await call(
          method,
          p.op === "search"
            ? {
                search_expression: await local.english(p.term),
                max_results: "25",
              }
            : {},
        );
        return local.results(array(r.foods?.food));
      }
      case "food":
        return products.portions(number(p.food));
      case "star":
        return call(p.remove ? "food.delete_favorite" : "food.add_favorite", {
          food_id: number(p.food),
        });
      case "sync": {
        const r = await call("food_entries.get.v2", { date });
        const entries = array(r.food_entries?.food_entry);
        const ru = await local.russian(
          entries.flatMap((x) => [x.food_entry_name, x.serving_description]),
        );
        return entries.map((x) => ({
          id: x.food_entry_id,
          remote: true,
          name: ru(x.food_entry_name),
          originalName: x.food_entry_name,
          meal: Math.max(0, meals.indexOf(x.meal)),
          m: macros(x),
          qty: Number(x.number_of_units),
          info: ru(x.serving_description),
        }));
      }
      case "month": {
        const r = await call("food_entries.get_month.v2", { date });
        return array(r.month?.day).map((x) => ({
          day: new Date(Number(x.date_int) * 86400000)
            .toISOString()
            .slice(0, 10),
          m: macros(x),
        }));
      }
      case "erase":
        return call("food_entry.delete", { food_entry_id: number(p.id) });
      case "copyRemote":
        return call("food_entries.copy", {
          from_date: String(+date - 1),
          to_date: date,
        });
      case "write": {
        check(meal && typeof p.name === "string" && p.name.trim());
        const args = {
          meal,
          food_entry_name: p.name,
          number_of_units: units(p.qty),
        };
        return p.id
          ? call("food_entry.edit", { ...args, food_entry_id: number(p.id) })
          : call("food_entry.create", {
              ...args,
              date,
              food_id: number(p.food),
              serving_id: number(p.serving),
            });
      }
      default:
        check(false);
    }
  }
  async function lookup(food_id) {
    const r = await api("food.get.v6", { food_id });
    const servings = array(r.food?.servings?.serving);
    const ru = await local.russian([
      r.food?.food_name,
      ...servings.map((x) => x.serving_description),
    ]);
    return servings.map((x) => ({
      serving: String(x.serving_id),
      product: ru(r.food.food_name),
      name: ru(x.serving_description),
      grams:
        x.metric_serving_unit === "g" && Number(x.metric_serving_amount) > 0
          ? Number(x.metric_serving_amount)
          : undefined,
      m: macros(x),
    }));
  }
  const products = catalog(lookup);
  return { status, grant, run, products };
}
