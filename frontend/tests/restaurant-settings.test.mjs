import test from "node:test";
import assert from "node:assert/strict";
import { isSectionDirty, mergeSection, parseHours, timeoutPresets } from "../src/features/restaurant-settings/settings-options.ts";

test("saving a settings tab excludes unsaved changes from other tabs", () => {
  const saved = { nameEn: "Cafe", currency: "USD", usdToKhrRate: 4000, paymentMethods: ["CASH_USD"], version: 7 };
  const draft = { ...saved, nameEn: "New Cafe", currency: "KHR", usdToKhrRate: 4100 };
  const payload = mergeSection(saved, draft, "payment");
  assert.equal(payload.nameEn, "Cafe");
  assert.equal(payload.currency, "KHR");
  assert.equal(payload.version, 7);
  assert.equal(isSectionDirty(saved, draft, "general"), true);
  assert.equal(isSectionDirty(payload, draft, "payment"), false);
});

test("opening hours accept daily schedules and preserve custom schedules", () => {
  assert.deepEqual(parseHours("08:00 – 22:00"), ["08:00", "22:00"]);
  assert.deepEqual(parseHours("18:00-02:00"), ["18:00", "02:00"]);
  assert.equal(parseHours("Mon-Fri 8am; Sat 10am"), null);
  assert.equal(parseHours("29:00-10:00"), null);
  assert.equal(parseHours(null), null);
  assert.ok(timeoutPresets.includes(240));
});
