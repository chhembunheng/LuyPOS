import test from "node:test";
import assert from "node:assert/strict";
import { activeWorkspace, can, getWorkspaceLinks, workspaces } from "../src/features/identity/access.ts";
import { roleAccess } from "../src/features/identity/employee-types.ts";
import { isSameOrigin } from "../src/features/identity/origin.ts";
import { assignablePermissions, roleTablePage } from "../src/features/identity/role-types.ts";

test("role table searches names and codes and sorts the complete result before paging", () => {
  const roles = [
    { code: "OWNER", name: "Owner", isBuiltIn: true, permissions: ["role.manage", "staff.view"] },
    { code: "CASHIER", name: "Cashier", isBuiltIn: false, permissions: ["payment.view"] },
    { code: "WAITER", name: "Waiter", isBuiltIn: false, permissions: [] },
  ];
  const page = roleTablePage(roles, 2, 1, "", "name");
  assert.equal(page.total, 3);
  assert.equal(page.items[0].code, "OWNER");
  assert.deepEqual(roleTablePage(roles, 1, 10, "cash", "permissionCount").items.map(role => role.code), ["CASHIER"]);
  assert.deepEqual(roleTablePage(roles, 1, 10, "", "permissionCount", true).items.map(role => role.code), ["OWNER", "CASHIER", "WAITER"]);
  assert.deepEqual(roles.map(role => role.code), ["OWNER", "CASHIER", "WAITER"]);
});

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

test("dashboard-only staff see a dashboard sidebar link", () => {
  const session = { id: 12, username: "staff", role: "CUSTOM_example", permissions: ["dashboard.view"] };
  assert.deepEqual(getWorkspaceLinks(session).map(link => link.href), ["/dashboard"]);
});

test("employee access submits only the selected role and clears direct permission overrides", () => {
  assert.deepEqual(roleAccess("CUSTOM_WAITER"), { role: "CUSTOM_WAITER", permissions: [], excludedPermissions: [] });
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
