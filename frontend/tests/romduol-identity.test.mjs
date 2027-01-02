import test from "node:test";
import assert from "node:assert/strict";
import { roleTablePage } from "../src/features/identity/role-types.ts";

test("Khmer role display names are searchable without changing stable role codes", () => {
  const roles = [
    { code: "OWNER", name: "Owner", nameKh: "ម្ចាស់ហាង", isBuiltIn: true, isProtected: true, permissions: [], employeeCount: 1 },
    { code: "STAFF", name: "Staff", nameKh: "បុគ្គលិក", isBuiltIn: true, isProtected: false, permissions: [], employeeCount: 0 },
  ];
  assert.equal(roleTablePage(roles, 1, 10, "ម្ចាស់ហាង").items[0].code, "OWNER");
  assert.equal(roleTablePage(roles, 1, 10, "បុគ្គលិក").items[0].code, "STAFF");
  assert.equal(roleTablePage(roles, 1, 10, "Owner").items[0].code, "OWNER");
});
