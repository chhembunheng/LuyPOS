import test from "node:test";
import assert from "node:assert/strict";
import { groupTablesByArea, summarizeTables } from "../src/features/dining/table-board.ts";

const table = (id, diningAreaId, areaName, state, isActive = true) => ({
  id, diningAreaId, areaName, state, isActive, number: String(id), displayName: String(id), seatCapacity: 4, session: null,
});

test("table board groups tables by area while retaining the current page ordering", () => {
  const tables = [table(1, 2, "Main hall", "AVAILABLE"), table(3, 1, "Terrace", "CLEANING"), table(2, 2, "Main hall", "OCCUPIED")];
  assert.deepEqual(groupTablesByArea(tables).map(group => [group.name, group.tables.map(item => item.id)]),
    [["Main hall", [1, 2]], ["Terrace", [3]]]);
});

test("the status summary counts every visible table once, including inactive tables", () => {
  const tables = [table(1, 1, "Main", "AVAILABLE"), table(2, 1, "Main", "OCCUPIED"), table(3, 1, "Main", "BILL_REQUESTED"),
    table(4, 1, "Main", "CLEANING"), table(5, 1, "Main", "AVAILABLE", false), table(6, 1, "Main", "OUT_OF_SERVICE")];
  assert.deepEqual(summarizeTables(tables), { AVAILABLE: 1, OCCUPIED: 1, BILL_REQUESTED: 1, CLEANING: 1, OUT_OF_SERVICE: 2 });
});
