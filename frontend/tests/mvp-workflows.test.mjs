import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { guestOrderingAllows } from "../src/features/ordering/routes.ts";
import { reportOptions } from "../src/features/finance/routes.ts";
import { messages } from "../src/features/preferences/messages.ts";

const source = path => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");

test("guest reorder is a read-only authenticated proxy route", () => {
  assert.equal(guestOrderingAllows("orders/123/again", "GET"), true);
  assert.equal(guestOrderingAllows("orders/123/again", "POST"), false);
  assert.equal(guestOrderingAllows("orders/0/again", "GET"), false);
  const screen = source("features/ordering/guest-orders.tsx");
  assert.match(screen, /current\.attempt \|\| current\.items\.length \+ data\.items\.length > 30/);
  assert.match(screen, /router\.push\(guestHref\(guestRoutes\.cart, lang\)\)/);
});

test("closing report and all six workflow labels are available in Khmer and Chinese", () => {
  assert.deepEqual(reportOptions.find(([code]) => code === "daily-closing"), ["daily-closing", "Daily closing report", "report.revenue"]);
  for (const label of ["Daily closing report", "Order again", "Reprint receipt", "Transfer table", "Merge tables", "Favorite products", "Choose or enter a reason"]) {
    assert.ok(messages[label]?.km);
    assert.ok(messages[label]?.zh);
  }
});

test("cashier favorites are employee and branch scoped and use a menu filter", () => {
  const cashier = source("features/billing/cashier-pos.tsx");
  const menu = source("features/billing/manual-cart.tsx");
  assert.match(cashier, /favoriteScope=.*employee\.id.*employee\.branchId/);
  assert.match(menu, /params\.append\("favoriteIds"/);
  assert.match(menu, /favoriteOnly && ids\.length === 0/);
  assert.match(menu, /aria-pressed=\{favorites\.includes\(item\.id\)\}/);
});
