import test from "node:test";
import assert from "node:assert/strict";
import { catalogProxyAllows } from "../src/features/catalog/routes.ts";
import { can, catalogRoutes, workspaces } from "../src/features/identity/access.ts";

test("the same-origin catalog proxy only forwards known method and resource combinations", () => {
  assert.equal(catalogProxyAllows("products/page", "GET"), true);
  assert.equal(catalogProxyAllows("products/page", "PUT"), false);
  assert.equal(catalogProxyAllows("categories/2", "DELETE"), true);
  assert.equal(catalogProxyAllows("stations/1/employees", "PUT"), true);
  assert.equal(catalogProxyAllows("stations/1/employees", "DELETE"), false);
  assert.equal(catalogProxyAllows("variants/2/1", "POST"), false);
  assert.equal(catalogProxyAllows("variants/2/1", "PUT"), true);
  assert.equal(catalogProxyAllows("variants/products/2", "GET"), true);
  assert.equal(catalogProxyAllows("products/../roles", "GET"), false);
});

test("variant and modifier navigation use their own catalog permissions", () => {
  const staff = { id: 12, username: "catalog", role: "CUSTOM_example", permissions: ["variant.view", "modifier.view"] };
  assert.deepEqual(workspaces.filter(({ permission }) => can(staff, permission)).map(({ href }) => href),
    [catalogRoutes.modifiers.page, catalogRoutes.variants.page]);
});
