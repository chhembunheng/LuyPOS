import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { recordNumber } from "../src/lib/record-number.ts";

test("record numbers start at one and continue across pages of different sizes", () => {
  assert.equal(recordNumber(0), 1);
  assert.equal(recordNumber(4), 5);
  assert.equal(recordNumber(0, 2, 10), 11);
  assert.equal(recordNumber(9, 2, 10), 20);
  assert.equal(recordNumber(0, 3, 25), 51);
  assert.equal(recordNumber(2, 1, 50), 3);
});

const source = path => readFile(new URL(`../src/${path}`, import.meta.url), "utf8");

test("shared data tables always display hash row numbers in sorted order", async () => {
  const table = await source("components/data-table/data-table.tsx");
  assert.match(table, /<TableHead[^>]+scope="col"[^>]*>#<\/TableHead>/);
  assert.match(table, /getPreExpandedRowModel\(\)\.rows\.findIndex/);
  assert.match(table, /recordNumber\(topIndex, data\?\.pagination\.page \?\? page, data\?\.pagination\.limit \?\? pageSize\)/);
  assert.match(table, /colSpan=\{table\.getVisibleLeafColumns\(\)\.length \+ 1\}/);
});

test("individual record tables also include hash row numbers", async () => {
  const screens = ["billing/invoice-workspace", "finance/expenses-screen", "finance/shifts-screen",
    "finance/report-table", "fulfillment/waiter-desk", "inventory/purchase-editor"];
  for (const screen of screens) {
    const text = await source(`features/${screen}.tsx`);
    assert.match(text, /(?:"#"|>#<\/th>)/, screen);
    assert.match(text, /recordNumber\(index/, screen);
  }
});
