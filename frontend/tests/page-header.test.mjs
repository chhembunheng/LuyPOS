import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

const screens = [
  "app/(workspace)/dashboard/page.tsx", "app/(workspace)/reports/page.tsx",
  "features/billing/cashier-pos.tsx", "features/billing/invoice-workspace.tsx", "features/billing/invoices-screen.tsx",
  "features/catalog/catalog-manager.tsx", "features/catalog/variant-products-screen.tsx",
  "features/dining/tables-screen.tsx", "features/ordering/staff-orders.tsx",
  "features/fulfillment/kitchen-display.tsx", "features/fulfillment/waiter-desk.tsx",
  "features/finance/shifts-screen.tsx", "features/finance/expenses-screen.tsx",
  "features/inventory/movements-screen.tsx", "features/inventory/stock-screen.tsx",
  "features/inventory/purchase-editor.tsx", "features/inventory/purchases-screen.tsx", "features/inventory/suppliers-screen.tsx",
  "features/identity/account-form.tsx", "features/identity/employee-manager.tsx",
  "features/identity/menu-order-editor.tsx", "features/identity/role-manager.tsx",
  "features/restaurant-settings/branch-manager.tsx", "features/restaurant-settings/settings-form.tsx",
];

test("all workspace page title implementations use the shared PageHeader", async () => {
  for (const path of screens) {
    const source = await readFile(new URL("../src/" + path, import.meta.url), "utf8");
    assert.match(source, /import \{ PageHeader \} from "@\/components\/page-header"/, path);
    assert.match(source, /<PageHeader title=/, path);
    assert.doesNotMatch(source, /<h1\b/, path);
  }
  const routes = await readdir(new URL("../src/app/(workspace)/", import.meta.url), { recursive: true });
  for (const route of routes.filter(path => /(?:^|[\\/])page\.tsx$/.test(path))) {
    const source = await readFile(new URL("../src/app/(workspace)/" + route.replaceAll("\\", "/"), import.meta.url), "utf8");
    assert.doesNotMatch(source, /<h1\b/, route);
  }
});

test("shared PageHeader owns the heading, responsive layout and action group", async () => {
  const source = await readFile(new URL("../src/components/page-header.tsx", import.meta.url), "utf8");
  assert.match(source, /data-slot="page-header"/);
  assert.match(source, /<h1[^>]*>\{title\}/);
  assert.match(source, /flex-wrap/);
  assert.match(source, /\{description &&/);
  assert.match(source, /\{children &&/);
});
