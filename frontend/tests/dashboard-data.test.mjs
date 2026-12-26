import test from "node:test";
import assert from "node:assert/strict";
import { sevenDayCollections, collectionScale } from "../src/features/finance/dashboard-data.ts";

test("the collection chart fills missing days without mixing currencies", () => {
  const rows = [["2026-12-26", "USD", 20], ["2026-12-24", "KHR", 4000], ["2026-12-23", "USD", -3]];
  const series = sevenDayCollections("2026-12-26", rows, "USD");
  assert.equal(series[0].date, "2026-12-20");
  assert.deepEqual(series.map(point => point.amount), [0, 0, 0, -3, 0, 0, 20]);
  assert.equal(sevenDayCollections("2026-12-26", rows, "KHR")[4].amount, 4000);
});

test("collection graphs keep refunds below zero, including when every day is negative", () => {
  for (const values of [[20, -10, 0], [-10, -2], [0, 0], [5, 15]]) {
    const scale = collectionScale(values);
    assert.ok(scale.ticks.some(tick => Math.abs(tick) < 1e-8));
    assert.ok(values.every(value => scale.position(value) >= 0 && scale.position(value) <= 100));
  }
  const scale = collectionScale([20, -10]);
  assert.ok(scale.position(20) < scale.position(0));
  assert.ok(scale.position(-10) > scale.position(0));
});
