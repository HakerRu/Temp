import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import pg from "pg";
import { action } from "./actions.mjs";
import { forecast, shift, reminderAt } from "../cycle.ts";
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
    const old = await client("save", { revision: 4, start, finish: null });
    const updatedProfile = await client("setup", {
      revision: 5,
      ...old.periods[0],
      finish: today,
      cycleDays: 30,
      remind: true,
    });
    assert.equal(updatedProfile.periods.length, 1);
    assert.equal(updatedProfile.periods[0].id, old.periods[0].id);
    assert.equal(updatedProfile.tracking.cycleDays, 30);
    assert.deepEqual((await client("wipe", { revision: 6 })).periods, []);
  } finally {
    await db.query("rollback");
    await db.end();
  }
});

test("Cycle estimate starts immediately, adapts to history and expires", () => {
  const periods = ["2026-06-14", "2026-05-17", "2026-04-19", "2026-03-21"].map(
    (start) => ({ start, finish: shift(start, 4) }),
  );
  assert.equal(forecast([], "2026-06-20", 30), null);
  assert.equal(forecast(periods.slice(0, 1), "2026-06-20", 30), "2026-07-14");
  assert.equal(forecast(periods.slice(0, 3), "2026-06-20", 30), "2026-07-14");
  assert.equal(forecast(periods, "2026-06-20", 30), "2026-07-12");
  assert.equal(forecast(periods, "2026-07-13", 30), null);
  assert.equal(
    forecast([...periods, { start: "2026-01-21" }], "2026-06-20", 30),
    null,
  );
  assert.equal(
    forecast([{ start: "2026-02-01", finish: "2026-02-28" }], "2026-03-01", 26),
    null,
  );
});

test("Reminder uses local time on the previous day, never sends late", () => {
  const date = reminderAt("2027-01-01", new Date("2026-12-20T14:00:00"));
  assert.equal(date.getFullYear(), 2026);
  assert.equal(date.getDate(), 31);
  assert.equal(date.getMonth(), 11);
  assert.equal(date.getHours(), 9);
  assert.equal(reminderAt("2027-01-01", new Date("2026-12-31T09:00:01")), null);
  assert.equal(reminderAt(null, new Date()), null);
});

test("Private preferences, atomic setup, overlap and erasure", async () => {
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
    const schema = readFileSync("api/schema.sql", "utf8");
    await db.query(schema);
    await db.query(schema);
    const {
      tracking: { today },
    } = await action(db, "anna", { op: "read" });
    await assert.rejects(action(db, "missing", { op: "read" }), {
      status: 403,
    });
    const payload = {
      op: "setup",
      start: shift(today, -10),
      finish: shift(today, -6),
      revision: 0,
      cycleDays: 30,
      remind: true,
    };
    await assert.rejects(action(db, "coach", payload), { status: 403 });
    for (const override of [
      { start: "0000-01-01", finish: null },
      { cycleDays: 365.1 },
      { cycleDays: 0 },
      { cycleDays: "29" },
      { cycleDays: 4 },
      { finish: shift(today, 1) },
      { finish: undefined },
      { remind: "true" },
    ])
      await assert.rejects(action(db, "anna", { ...payload, ...override }), {
        status: 400,
      });
    const empty = await action(db, "anna", { op: "read" });
    assert.equal(empty.tracking.enabled, false);
    assert.equal(empty.tracking.cycleDays, null);
    assert.equal(empty.tracking.hasPeriods, false);
    const result = await action(db, "anna", payload);
    assert.equal(result.tracking.cycleDays, 30);
    assert.equal(result.tracking.enabled, true);
    assert.equal(result.periods[0].finish, payload.finish);
    assert.equal(result.tracking.remind, true);
    await assert.rejects(action(db, "anna", { ...payload, revision: 1 }), {
      status: 409,
    });
    const prefs = {
      op: "preferences",
      revision: 1,
      cycleDays: 29,
      remind: false,
    };
    await assert.rejects(action(db, "coach", prefs), { status: 403 });
    const changed = await action(db, "anna", prefs);
    assert.equal(changed.tracking.cycleDays, 29);
    assert.equal(changed.tracking.remind, false);
    assert.deepEqual(changed.periods, result.periods);
    assert(!("tracking" in (await action(db, "coach", { op: "read" }))));
    const wiped = await action(db, "anna", { op: "wipe", revision: 2 });
    assert.equal(wiped.tracking.cycleDays, null);
    assert.equal(wiped.tracking.enabled, false);
    assert.equal(wiped.tracking.hasPeriods, false);
    assert.equal((await db.query("select * from periods")).rowCount, 0);
  } finally {
    await db.query("rollback");
    await db.end();
  }
});
