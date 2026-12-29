import test from "node:test";
import assert from "node:assert/strict";
import { requiredTender } from "../src/features/billing/payment-math.ts";

test("quick cash uses the same upward currency rounding as the API", () => {
  assert.equal(requiredTender(11, "USD", "USD", 4000), 11);
  assert.equal(requiredTender(11, "USD", "KHR", 4100), 45100);
  assert.equal(requiredTender(1.01, "USD", "KHR", 4000.25), 4041);
  assert.equal(requiredTender(4001, "KHR", "USD", 4000), 1.01);
  assert.equal(requiredTender(4000, "KHR", "KHR", 4000), 4000);
});
