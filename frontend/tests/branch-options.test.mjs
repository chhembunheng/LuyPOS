import test from "node:test";
import assert from "node:assert/strict";
import { branchTablePage, updateEmployeeSelection, visibleBranchEmployees } from "../src/features/restaurant-settings/branch-options.ts";

const branches = [
  { id: 1, code: "PP", name: "Phnom Penh", address: "Main road", isActive: true },
  { id: 2, code: "SR", name: "Siem Reap", address: "Sivatha", isActive: true },
  { id: 3, code: "BT", name: "Battambang", address: null, isActive: false },
];

test("branch table applies search and sorting before pagination", () => {
  assert.equal(branchTablePage(branches, 1, 10, "SIVATHA").items[0].id, 2);
  assert.equal(branchTablePage(branches, 1, 1, "", "name").items[0].id, 3);
  assert.equal(branchTablePage(branches, 2, 1, "", "name", true).total, 3);
  assert.deepEqual(branches.map(branch => branch.id), [1, 2, 3]);
});

test("search and assign employees preserves selected employees hidden by filtering", () => {
  const employees = [{ id: 1, username: "Dara", enabled: true }, { id: 2, username: "Sok", enabled: true }, { id: 3, username: "Dana", enabled: false }];
  const visible = visibleBranchEmployees(employees, [2], "da", "all");
  assert.deepEqual(visible.map(person => person.id), [1, 3]);
  const selected = updateEmployeeSelection([2], visible.map(person => person.id), true);
  assert.deepEqual(selected, [2, 1, 3]);
  assert.deepEqual(updateEmployeeSelection(selected, [1, 3], false), [2]);
  assert.deepEqual(visibleBranchEmployees(employees, [2], "", "assigned").map(person => person.id), [2]);
  assert.deepEqual(visibleBranchEmployees(employees, [2], "", "unassigned").map(person => person.id), [1, 3]);
});
