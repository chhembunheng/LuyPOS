import test from "node:test";
import assert from "node:assert/strict";
import { calendarDateValue, displayDate, displayDateTime, parseCalendarDate } from "../src/lib/dates.ts";

test("date-only controls display day-month-year while submitting the original ISO date", () => {
  const date = parseCalendarDate("2024-02-29");
  assert.ok(date);
  assert.equal(calendarDateValue(date), "2024-02-29");
  assert.equal(displayDate("2024-02-29"), "29-02-2024");
  assert.equal(parseCalendarDate("2025-02-29"), undefined);
  assert.equal(parseCalendarDate(""), undefined);
});

test("timestamp displays retain the selected business timezone and consistent date format", () => {
  assert.equal(displayDateTime("2026-12-31T19:10:00Z", "Asia/Phnom_Penh"), "01-01-2027 02:10");
  assert.equal(displayDateTime("2026-12-31T19:10:00Z", "UTC"), "31-12-2026 19:10");
});
