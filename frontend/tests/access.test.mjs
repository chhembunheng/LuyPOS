import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { activeWorkspace, can, getWorkspaceLinks, workspaces } from "../src/features/identity/access.ts";
import { roleAccess, employeeRolesAccess } from "../src/features/identity/employee-types.ts";
import { isSameOrigin } from "../src/features/identity/origin.ts";
import { assignablePermissions, canDeleteRole, roleTablePage } from "../src/features/identity/role-types.ts";
import { roleProxyAllows } from "../src/features/identity/role-routes.ts";

test("menu editor uses the shared shadcn select for the required parent menu", async () => {
  const editor = await readFile(new URL("../src/features/identity/menu-order-editor.tsx", import.meta.url), "utf8");
  assert.match(editor, /<FieldSelect aria-label=\{t\("Parent menu item"\)\} value=\{parentId \?\? ""\} required disabled=\{busy\}/);
  assert.match(editor, /onValueChange=\{value => setParentId\(Number\(value\) \|\| null\)\}/);
  assert.match(editor, /<SelectOption value="">\{t\("Select parent"\)\}<\/SelectOption>/);
  assert.match(editor, /parents\.map\(parent => <SelectOption key=\{parent\.id\} value=\{parent\.id\}>/);
});

test("menu editor uses shadcn selects for optional page links and required permissions", async () => {
  const editor = await readFile(new URL("../src/features/identity/menu-order-editor.tsx", import.meta.url), "utf8");
  assert.match(editor, /<FieldSelect aria-label=\{t\("Linked page"\)\} value=\{route\} disabled=\{busy \|\| protectedRoute\} onValueChange=\{setRoute\}/);
  assert.match(editor, /<SelectOption value="">\{t\("Permission group only"\)\}<\/SelectOption>/);
  assert.match(editor, /<SelectOption key=\{path\} value=\{path\} disabled=\{linkedRoutes\.has\(path\)\}>/);
  assert.match(editor, /<FieldSelect aria-label=\{t\("Permission"\)\} value=\{permission\} required disabled=\{busy \|\| node\?\.permission === "menu.update"\} onValueChange=\{setPermission\}/);
  assert.match(editor, /<SelectOption value="">\{t\("Select permission"\)\}<\/SelectOption>/);
});

test("menu saves and deletions use translated Sonner success toasts", async () => {
  const editor = await readFile(new URL("../src/features/identity/menu-order-editor.tsx", import.meta.url), "utf8");
  assert.match(editor, /import \{ toast \} from "sonner"/);
  assert.match(editor, /toast\.success\(t\("Menu changes saved\."\)\)/);
  assert.match(editor, /toast\.success\(t\("Menu item saved\."\)\)/);
  assert.match(editor, /toast\.success\(t\("Menu item deleted\."\)\)/);
  assert.doesNotMatch(editor, /<Alert variant="success"/);
});

test("role deletion is offered only for unassigned, unprotected roles", () => {
  const role = { code: "CUSTOM_example", name: "Waiter", isBuiltIn: false, isProtected: false, permissions: [], employeeCount: 0 };
  assert.equal(canDeleteRole(role), true);
  assert.equal(canDeleteRole({ ...role, employeeCount: 1 }), false);
  assert.equal(canDeleteRole({ ...role, isProtected: true }), false);
  assert.deepEqual(roleTablePage([role, { ...role, code: "STAFF", employeeCount: 5 }], 1, 10, "", "employeeCount", true).items.map(item => item.employeeCount), [5, 0]);
});

test("the role proxy forwards safe delete paths and allows Staff updates", () => {
  assert.equal(roleProxyAllows("roles/CUSTOM_1234567890abcdef1234567890abcdef", "DELETE"), true);
  assert.equal(roleProxyAllows("roles/STAFF", "PUT"), true);
  assert.equal(roleProxyAllows("roles/OWNER", "DELETE"), true);
  assert.equal(roleProxyAllows("roles/catalog", "DELETE"), false);
  assert.equal(roleProxyAllows("roles/../../settings", "DELETE"), false);
  assert.equal(roleProxyAllows("roles/STAFF", "POST"), false);
});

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
  assert.deepEqual(employeeRolesAccess(["CUSTOM_WAITER", "CUSTOM_CASHIER"]), {
    role: "CUSTOM_WAITER", roles: ["CUSTOM_WAITER", "CUSTOM_CASHIER"], permissions: [], excludedPermissions: [],
  });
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

import { orderedWorkspaceLinks, orderedWorkspaceGroups } from "../src/features/identity/access.ts";
import { flattenMenuOrder, moveMenuNode } from "../src/features/identity/role-types.ts";

test("sidebar follows menu and submenu order and hides unauthorized pages and actions", () => {
  const node = (id, label, kind, permission = null, children = []) => ({ id, label, kind, permission, canAssign: true, children });
  const catalog = [
    node(1, "Catalog", "MODULE", null, [node(2, "Menu setup", "SUBMODULE", null, [
      node(3, "Products", "PAGE", "product.view", [node(4, "Create", "PAGE_ACTION", "product.create")]),
      node(5, "Categories", "PAGE", "category.view"),
    ])]),
    node(6, "Service", "MODULE", null, [node(7, "Dining room", "SUBMODULE", null, [node(8, "Tables", "PAGE", "table.view")])]),
  ];
  const session = { id: 12, username: "staff", role: "STAFF", permissions: ["product.view", "table.view"] };
  const revised = moveMenuNode(catalog, 6, -1);
  assert.deepEqual(flattenMenuOrder(revised), [6, 7, 8, 1, 2, 3, 4, 5]);
  assert.deepEqual(flattenMenuOrder(moveMenuNode(catalog, 5, -1)), [1, 2, 5, 3, 4, 6, 7, 8]);
  assert.deepEqual(flattenMenuOrder(moveMenuNode(catalog, 4, -1)), flattenMenuOrder(catalog));
  const links = orderedWorkspaceLinks(session, revised);
  assert.deepEqual(links.map(({ href, submenu }) => [href, submenu]), [["/tables", "Tables & orders"], ["/products", "Menu & items"]]);
  assert.deepEqual(orderedWorkspaceGroups(links), ["Service", "Catalog"]);
  assert.equal(roleProxyAllows("roles/catalog/order", "PUT"), true);
  assert.equal(roleProxyAllows("roles/catalog/order", "POST"), false);
});

import { reorderMenuNode } from "../src/features/identity/role-types.ts";

test("dragging menus, submenus and pages preserves their parents and supports before and after drops", () => {
  const node = (id, children = []) => ({ id, children });
  const catalog = [node(1, [node(2, [node(3, [node(4)]), node(5), node(6)]), node(7)]), node(8)];
  const original = flattenMenuOrder(catalog);
  assert.deepEqual(flattenMenuOrder(reorderMenuNode(catalog, 8, 1, "before")), [8, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(flattenMenuOrder(reorderMenuNode(catalog, 2, 7, "after")), [1, 7, 2, 3, 4, 5, 6, 8]);
  assert.deepEqual(flattenMenuOrder(reorderMenuNode(catalog, 3, 6, "after")), [1, 2, 5, 6, 3, 4, 7, 8]);
  assert.deepEqual(flattenMenuOrder(reorderMenuNode(catalog, 6, 3, "before")), [1, 2, 6, 3, 4, 5, 7, 8]);
  assert.deepEqual(reorderMenuNode(catalog, 3, 7, "before"), catalog);
  assert.deepEqual(reorderMenuNode(catalog, 3, 4, "after"), catalog);
  assert.deepEqual(reorderMenuNode(catalog, 5, 5, "before"), catalog);
  assert.deepEqual(reorderMenuNode(catalog, 5, 999, "after"), catalog);
  assert.deepEqual(flattenMenuOrder(catalog), original);
});

test("Dashboard is pinned above reordered sidebar menus when the employee has access", () => {
  const node = (id, label, kind, permission = null, children = []) => ({ id, label, kind, permission, canAssign: true, children });
  const catalog = [node(1, "Service", "MODULE", null, [node(2, "Dining room", "SUBMODULE", null, [node(3, "Tables", "PAGE", "table.view")])]),
    node(4, "Management", "MODULE", null, [node(5, "Overview", "SUBMODULE", null, [node(6, "Dashboard", "PAGE", "dashboard.view")])])];
  const session = { id: 12, username: "staff", role: "STAFF", permissions: ["dashboard.view", "table.view"] };
  const links = orderedWorkspaceLinks(session, catalog);
  assert.deepEqual(links.map(({ href, group, submenu }) => [href, group, submenu]), [["/dashboard", undefined, undefined], ["/tables", "Service", "Tables & orders"]]);
  assert.deepEqual(orderedWorkspaceGroups(links), [undefined, "Service"]);
  assert.deepEqual(orderedWorkspaceLinks({ ...session, permissions: ["table.view"] }, catalog).map(link => link.href), ["/tables"]);
});

import { menuIconChanges, setMenuNodeIcon } from "../src/features/identity/role-types.ts";

test("menu management is owner-only and carries saved icons through each navigation level", () => {
  const page = { id: 3, label: "Menu Management", kind: "PAGE", permission: "menu.view", icon: "list-tree", children: [] };
  const submenu = { id: 2, label: "Configuration", kind: "SUBMODULE", icon: "settings", children: [page] };
  const catalog = [{ id: 1, label: "Management", kind: "MODULE", icon: "shield-check", children: [submenu] }];
  const owner = { id: 1, username: "owner", role: "OWNER", permissions: ["menu.view", "menu.update"] };
  const link = orderedWorkspaceLinks(owner, catalog).find(link => link.href === "/menu-management");
  assert.deepEqual(link, { href: "/menu-management", label: "Menu Management", group: "Administration", submenu: "Settings", icon: "list-tree", groupIcon: "shield-check", submenuIcon: "settings" });
  assert.equal(getWorkspaceLinks({ ...owner, permissions: [] }).some(link => link.href === "/menu-management"), false);
  assert.equal(getWorkspaceLinks({ ...owner, role: "STAFF" }).some(link => link.href === "/menu-management"), false);
  const changes = setMenuNodeIcon(setMenuNodeIcon(catalog, 3, "folder"), 1, null);
  assert.deepEqual(menuIconChanges(changes, catalog), [{ id: 1, icon: null }, { id: 3, icon: "folder" }]);
  assert.deepEqual(menuIconChanges(catalog, catalog), []);
  assert.equal(catalog[0].children[0].children[0].icon, "list-tree");
  assert.equal(roleProxyAllows("workspace/menu", "PUT"), true);
  assert.equal(roleProxyAllows("workspace/menu", "DELETE"), false);
});

test("renamed menus and pages use stable identities, and deleting a configured page removes its sidebar link", () => {
  const catalog = [{ id: 1, slug: "custom-menu.test", kind: "MODULE", label: "Daily operations", customName: true, children: [
    { id: 2, slug: "custom-menu.submenu", kind: "SUBMODULE", label: "Our tables", customName: true, children: [
      { id: 3, slug: "access-catalog.service.dining-room.tables", kind: "PAGE", label: "Table board", customName: true, permission: "table.view", route: "/tables", children: [] },
      { id: 4, slug: "custom-menu.permission", kind: "PAGE", label: "Permissions", customName: true, route: null, children: [] },
    ] },
  ] }];
  const session = { id: 10, username: "staff", role: "STAFF", permissions: ["table.view", "product.view"] };
  const links = orderedWorkspaceLinks(session, catalog);
  assert.deepEqual(links.map(({ href, label, group, groupKey, submenu, submenuKey }) => ({ href, label, group, groupKey, submenu, submenuKey })), [{ href: "/tables", label: "Table board", group: "Daily operations", groupKey: "1", submenu: "Our tables", submenuKey: "2" }]);
  assert.deepEqual(orderedWorkspaceGroups(links), ["1"]);
  assert.deepEqual(orderedWorkspaceLinks(session, [{ ...catalog[0], children: [] }]), []);
  assert.equal(roleProxyAllows("workspace/menu/nodes", "POST"), true);
  assert.equal(roleProxyAllows("workspace/menu/nodes/3", "PUT"), true);
  assert.equal(roleProxyAllows("workspace/menu/nodes/3", "DELETE"), true);
  assert.equal(roleProxyAllows("workspace/menu/nodes/0", "DELETE"), false);
});
