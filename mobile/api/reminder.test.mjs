import test from "node:test";
import assert from "node:assert/strict";
import { identifier, scheduleReminder } from "../reminder-plan.ts";

function phone(granted) {
  const jobs = new Map([["water", {}]]);
  const api = {
    pending: jobs,
    prompts: 0,
    channels: 0,
    AndroidImportance: { DEFAULT: 3 },
    SchedulableTriggerInputTypes: { DATE: "date" },
    cancelScheduledNotificationAsync: async (id) => jobs.delete(id),
    getPermissionsAsync: async () => ({ granted, canAskAgain: true }),
    requestPermissionsAsync: async () => {
      api.prompts++;
      return { granted: true };
    },
    setNotificationChannelAsync: async () => {
      api.channels++;
    },
    scheduleNotificationAsync: async (job) => jobs.set(job.identifier, job),
  };
  return api;
}

test("Local reminder replaces only its own job and cancels on pause, expiry or wipe", async () => {
  const api = phone(true);
  const date = new Date("2027-01-03T09:00:00");
  await scheduleReminder(api, true, true, false, date);
  assert.equal(api.channels, 1);
  assert.equal(api.pending.get(identifier).trigger.date, date);
  assert.equal(api.pending.get(identifier).trigger.type, "date");
  const later = new Date("2027-01-04T09:00:00");
  await scheduleReminder(api, true, true, false, later);
  assert.equal(api.pending.size, 2);
  assert.equal(api.pending.get(identifier).trigger.date, later);
  await scheduleReminder(api, true, true, false, null);
  assert(!api.pending.has(identifier));
  await scheduleReminder(api, true, true, false, date);
  await scheduleReminder(api, true, false, true, date);
  assert.deepEqual([...api.pending.keys()], ["water"]);
  assert.equal(api.prompts, 0);
});
test("iOS does not prompt in background or on denied permission without a user action", async () => {
  const api = phone(false);
  const date = new Date("2027-01-03T09:00:00");
  assert.match(
    await scheduleReminder(api, false, true, false, date),
    /Разрешите/,
  );
  assert.equal(api.prompts, 0);
  assert(!api.pending.has(identifier));
  await scheduleReminder(api, false, true, true, date);
  assert.equal(api.prompts, 1);
  assert(api.pending.has(identifier));
  assert.equal(api.channels, 0);
  api.getPermissionsAsync = async () => ({
    granted: false,
    canAskAgain: false,
  });
  assert.match(
    await scheduleReminder(api, false, true, true, date),
    /Разрешите/,
  );
  assert(!api.pending.has(identifier));
  assert.equal(api.prompts, 1);
});
