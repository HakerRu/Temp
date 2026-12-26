import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import pg from "pg";
import { action } from "./actions.mjs";
import { forecast, shift } from "../cycle.ts";
test("Forecast skips sparse and variable histories", () => {
  const periods = ["2026-03-26", "2026-02-26", "2026-01-29", "2026-01-01"].map(
    (start) => ({ start }),
  );
  assert.equal(forecast(periods, "2026-04-01"), "2026-04-23");
  assert.equal(forecast(periods.slice(0, 3), "2026-04-01"), null);
  assert.equal(
    forecast([...periods, { start: "2025-11-20" }], "2026-04-01"),
    null,
  );
});
test("Personal dates, authorization, conflicts, adjustments and chat", async () => {
  const db = new pg.Client({
    host: resolve(".data"),
    database: "postgres",
    port: 55572,
    user: "temp",
  });
  await db.connect();
  try {
    await db.query(
      "begin; create schema test_temp; set local search_path=test_temp;",
    );
    await db.query(readFileSync("api/schema.sql", "utf8"));
    const client = (op = "read", p = {}) => action(db, "anna", { op, ...p });
    const coach = (op = "read", p = {}) => action(db, "coach", { op, ...p });
    const {
      tracking: { today },
      workout: { id: workout, exercises },
    } = await client("toggle", { revision: 0 });
    const start = shift(today, -3);
    const {
      periods: [period],
    } = await client("save", { revision: 1, start, finish: null });
    await assert.rejects(
      client("save", { revision: 2, start, finish: today }),
      /пересекаются/,
    );
    await assert.rejects(
      client("save", { revision: 2, start, finish: shift(today, 1) }),
      /даты/,
    );
    await assert.rejects(coach("wipe", { revision: 2 }), /доступа/);
    await assert.rejects(client("wipe", { revision: 1 }), /изменились/);
    await client("save", { revision: 2, ...period, finish: today });
    await client("request", { body: "Полегче", workout });
    await assert.rejects(
      client("request", { body: "Повтор", workout }),
      /отправлен/,
    );
    const view = await coach();
    assert.equal(view.request.body, "Полегче");
    assert(!("periods" in view || "tracking" in view));
    assert(!JSON.stringify(view).includes(start));
    const items = exercises.map((x) => ({ ...x, kg: 5, reps: 9 }));
    await assert.rejects(client("plan", { workout, items }), /недоступно/);
    await coach("plan", { workout, items });
    await coach("message", { body: "Готово" });
    const updated = await client();
    assert.equal(updated.workout.exercises[0].kg, 5);
    assert.equal(updated.messages[0].mine, false);
    assert(updated.request.resolved);
    await client("delete", { revision: 3, id: period.id });
    await client("save", { revision: 4, start, finish: null });
    assert.deepEqual((await client("wipe", { revision: 5 })).periods, []);
  } finally {
    await db.query("rollback");
    await db.end();
  }
});
