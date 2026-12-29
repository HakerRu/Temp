import { config } from "./config.mjs";
import { createServer } from "node:http";
import { randomUUID, randomInt } from "node:crypto";
import { check, RequestError } from "./validation.mjs";

// A local two-profile demo. Never trust a client-supplied role for data calls.
export function pairingCodes() {
  const code = () => String(randomInt(10000000, 100000000));
  const anna = code();
  let coach = code();
  while (coach === anna) coach = code();
  return { anna, coach };
}

export function mobileServer({ execute, host, codes }) {
  const { metroPort } = config();
  const origins = new Set([
    `http://localhost:${metroPort}`,
    `http://127.0.0.1:${metroPort}`,
  ]);
  const local = host === "127.0.0.1";
  if (!local && !codes) throw Error("Для локальной сети нужны коды доступа");
  const tokens = { anna: randomUUID(), coach: randomUUID() };
  let failures = 0,
    reset = 0;
  return createServer(
    { requestTimeout: 12000, headersTimeout: 8000 },
    async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("X-Content-Type-Options", "nosniff");
      const reply = (status, data) =>
        res.writeHead(status).end(JSON.stringify(data));
      try {
        const origin = req.headers.origin;
        if (origin) {
          check(local && origins.has(origin), "Нет доступа", 403);
          res.setHeader("Access-Control-Allow-Origin", origin);
          res.setHeader(
            "Access-Control-Allow-Headers",
            "Content-Type,Authorization",
          );
          res.setHeader("Access-Control-Allow-Methods", "POST");
        }
        if (req.method === "OPTIONS") return res.writeHead(204).end();
        check(
          req.method === "POST" && req.url === "/mobile",
          "Нет маршрута",
          404,
        );
        check(
          req.headers["content-type"]?.split(";")[0].trim() ===
            "application/json",
          "Ожидается JSON",
          415,
        );
        const limit = 16000;
        check(
          !(Number(req.headers["content-length"]) > limit),
          "Слишком большой запрос",
          413,
        );
        let size = 0;
        const chunks = [];
        for await (const chunk of req) {
          size += chunk.length;
          check(size <= limit, "Слишком большой запрос", 413);
          chunks.push(chunk);
        }
        let payload;
        try {
          payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        } catch {
          check(false, "Проверьте JSON");
        }
        check(typeof payload?.op === "string");
        if (payload.op === "demo") {
          const { role, code } = payload;
          check(role === "anna" || role === "coach");
          if (!local) {
            check(code, "Введите код из терминала на Mac", 401);
            if (Date.now() >= reset) {
              reset = Date.now() + 60000;
              failures = 0;
            }
            check(failures < 6, "Повторите через минуту", 429);
            if (code !== codes[role]) {
              failures++;
              check(false, "Проверьте код выбранной роли", 401);
            }
          }
          return reply(200, { token: tokens[role] });
        }
        const login = Object.keys(tokens).find(
          (k) => req.headers.authorization === "Bearer " + tokens[k],
        );
        check(login, "Войдите снова", 401);
        return reply(200, await execute(login, payload));
      } catch (error) {
        const known = error instanceof RequestError;
        return reply(known ? error.status : 500, {
          error: known ? error.message : "Ошибка сервера",
        });
      }
    },
  );
}
