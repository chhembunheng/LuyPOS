import test from "node:test";
import assert from "node:assert/strict";
import { activeWorkspace, can, getDashboardNavigation, getWorkspaceLinks, workspaces } from "../src/features/identity/access.ts";
import { applyPresets } from "../src/features/identity/employee-types.ts";
import { isSameOrigin } from "../src/features/identity/origin.ts";
import { assignablePermissions } from "../src/features/identity/role-types.ts";

test("custom-role navigation reflects live capability grants", () => {
  const session = { id: 12, username: "lead", role: "CUSTOM_example", permissions: ["staff.view"] };
  assert.deepEqual(workspaces.filter(({ permission }) => can(session, permission)).map(({ href }) => href),
    ["/employees"]);
  assert.equal(can({ ...session, role: "OWNER" }, "role.manage"), true);
});

test("the workspace shell receives only permitted navigation and search destinations", () => {
  const session = { id: 12, username: "cashier", role: "CUSTOM_example", permissions: ["table.view", "payment.view"] };
  const links = getWorkspaceLinks(session);
  assert.deepEqual(links.map(({ href, group }) => [href, group]), [
    ["/tables", "Service"], ["/pos", "Service"], ["/invoices", "Service"],
  ]);
  assert.equal(activeWorkspace(links, "/invoices/14")?.label, "Invoices");
  assert.equal(activeWorkspace(links, "/invoices-extra"), undefined);
  assert.equal(activeWorkspace(links, "/employees"), undefined);
});

test("the dashboard promotes POS and shows each permitted module once", () => {
  const session = { id: 12, username: "owner", role: "OWNER", permissions: [] };
  const { featured, shortcuts, groups } = getDashboardNavigation(session);
  assert.equal(featured.href, "/pos");
  assert.deepEqual(shortcuts.map(({ href }) => href), ["/tables", "/orders", "/waiter"]);
  assert.deepEqual(groups.map(({ group }) => group), ["Service", "Catalog", "Inventory", "Finance", "Administration"]);
  const rendered = [featured, ...shortcuts, ...groups.flatMap(({ links }) => links)].map(({ href }) => href);
  const permitted = getWorkspaceLinks(session).filter(({ group }) => group).map(({ href }) => href);
  assert.deepEqual(rendered.sort(), permitted.sort());
});

test("the dashboard features the best available link for restricted staff", () => {
  const session = { id: 12, username: "floor", role: "CUSTOM_example", permissions: ["table.view", "order.view", "product.view"] };
  const { featured, shortcuts, groups } = getDashboardNavigation(session);
  assert.equal(featured.href, "/tables");
  assert.deepEqual(shortcuts.map(({ href }) => href), ["/orders"]);
  assert.deepEqual(groups.map(({ group, links }) => [group, links.map(({ href }) => href)]), [["Catalog", ["/products"]]]);
});

test("the dashboard has no shortcuts or groups when no modules are assigned", () => {
  const session = { id: 12, username: "staff", role: "CUSTOM_example", permissions: ["dashboard.view"] };
  assert.deepEqual(getDashboardNavigation(session), { featured: undefined, shortcuts: [], groups: [] });
});

test("combining presets retains individual grants and removes duplicates", () => {
  assert.deepEqual(applyPresets(["staff.view"], ["Cashier", "Waiter"], {
    Cashier: ["table.view", "payment.create"], Waiter: ["table.view", "order.serve"],
  }), ["order.serve", "payment.create", "staff.view", "table.view"]);
});

test("browser writes require the canonical frontend origin", () => {
  const request = (origin) => new Request("https://pos.example/api/auth/login", {
    method: "POST",
    headers: origin ? { origin, host: "internal:3000" } : {},
  });
  assert.equal(isSameOrigin(request("https://pos.example"), "https://pos.example"), true);
  assert.equal(isSameOrigin(request("https://other.example"), "https://pos.example"), false);
  assert.equal(isSameOrigin(request(null), "https://pos.example"), false);
});

test("selecting a module excludes owner-only actions", () => {
  const leaf = (permission, canAssign) => ({ permission, canAssign, children: [] });
  const group = { permission: null, canAssign: false, children: [leaf("staff.view", true), leaf("staff.create", false)] };
  assert.deepEqual(assignablePermissions(group), ["staff.view"]);
});
