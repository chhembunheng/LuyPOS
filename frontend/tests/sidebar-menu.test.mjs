import test from "node:test";
import assert from "node:assert/strict";
import { getWorkspaceLinks, orderedWorkspaceGroups, orderedWorkspaceLinks, workspaces } from "../src/features/identity/access.ts";
import { simpleSidebarLinks, sidebarFavorites } from "../src/features/identity/sidebar-menu.ts";

test("the simple menu lists every available page once in clear groups", () => {
  const links = getWorkspaceLinks({ id: 1, username: "owner", role: "OWNER", permissions: workspaces.map(page => page.permission) });
  const menu = simpleSidebarLinks(links);
  assert.equal(menu.length, links.length);
  assert.equal(new Set(menu.map(page => page.href)).size, links.length);
  assert.deepEqual([...new Set(menu.map(page => page.group))], [undefined, "Sales", "Restaurant", "Food & Drinks", "Stock", "Buying", "Money", "Reports", "Tables", "Staff", "Settings"]);
  assert.equal(orderedWorkspaceGroups(menu).length, 11);
  assert.equal(menu.find(page => page.href === "/pos").label, "POS");
  assert.equal(menu.find(page => page.href === "/modifiers").label, "Add-ons");
  assert.ok(menu.every(page => !page.submenu));
});

test("restricted staff only receive authorized links and favorites", () => {
  const links = simpleSidebarLinks(getWorkspaceLinks({ id: 2, username: "staff", role: "STAFF", permissions: ["dashboard.view", "kitchen.view"] }));
  assert.deepEqual(links.map(page => page.label), ["Home", "Kitchen"]);
  assert.deepEqual(sidebarFavorites(links, ["/kitchen", "/employees", "/kitchen"]).map(page => page.href), ["/kitchen"]);
});

test("custom navigation and renamed page labels are respected", () => {
  const links = simpleSidebarLinks([
    { href: "/tables", label: "Table board", customLabel: true },
    { href: "/orders", label: "Our orders", group: "Daily work", groupKey: "123", customGroup: true },
  ]);
  assert.equal(links[0].label, "Table board");
  assert.equal(links[1].group, "Daily work");
  assert.equal(links[1].groupKey, "123");
});

test("saved direct menu pages follow database names, icons, grouping and order", () => {
  const page = (id, route, label) => ({ id, slug: `access-catalog.old.${id}`, kind: "PAGE", label, route, children: [] });
  const catalog = [
    { id: 1, slug: "access-catalog.sidebar-food-drinks", kind: "MODULE", label: "Food & Drinks", icon: "utensils", children: [page(5, "/products", "Food"), page(4, "/categories", "Categories")] },
    { id: 2, slug: "access-catalog.sidebar-sales", kind: "MODULE", label: "Daily sales", customName: true, children: [page(6, "/orders", "Orders")] },
  ];
  const session = { id: 3, username: "staff", role: "STAFF", permissions: ["category.view", "product.view", "order.view"] };
  const links = orderedWorkspaceLinks(session, catalog);
  assert.deepEqual(links.map(({ href, label, group }) => [href, label, group]), [["/products", "Food", "Food & Drinks"], ["/categories", "Categories", "Food & Drinks"], ["/orders", "Orders", "Daily sales"]]);
  assert.deepEqual(orderedWorkspaceGroups(links), ["1", "2"]);
  assert.equal(links[0].groupIcon, "utensils");
  assert.ok(links.every(link => !link.submenu));
  assert.deepEqual(orderedWorkspaceLinks(session, [catalog[1], catalog[0]]).map(link => link.href), ["/orders", "/products", "/categories"]);
});
