import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const readSource = path => readFile(new URL(`../src/${path}`, import.meta.url), "utf8");

test("the root layout mounts the shared themed Sonner toaster", async () => {
  const [layout, provider] = await Promise.all([
    readSource("app/layout.tsx"),
    readSource("features/preferences/provider.tsx"),
  ]);
  assert.match(layout, /<PreferenceToaster\s*\/>/);
  assert.match(provider, /<Toaster theme=\{theme \?\? "system"\} richColors position="bottom-right"/);
});

test("record mutation screens use Sonner success notifications instead of inline success alerts", async () => {
  const screens = [
    "identity/menu-order-editor", "identity/employee-manager", "identity/role-manager",
    "catalog/catalog-manager", "catalog/definition-screens", "restaurant-settings/settings-form",
    "dining/tables-screen", "inventory/suppliers-screen", "inventory/purchase-editor", "inventory/stock-screen",
    "billing/cashier-pos", "billing/invoice-workspace", "finance/expenses-screen", "finance/shifts-screen",
    "fulfillment/kitchen-display", "fulfillment/waiter-desk", "fulfillment/guest-service",
    "ordering/staff-orders", "ordering/product-order-form", "ordering/cart-screen", "ordering/bill-screen",
  ];
  for (const screen of screens) {
    const source = await readSource(`features/${screen}.tsx`);
    assert.match(source, /toast\.success\(/, screen);
    assert.doesNotMatch(source, /<Alert\b[^>]*\bvariant=(?:"success"|\{[^}]*"success"[^}]*\})/, screen);
  }
  const orders = await readSource("app/(guest-ordering)/my-orders/page.tsx");
  assert.doesNotMatch(orders, /<Alert\b[^>]*variant="success"/);
});

test("catalog bulk deletion only reports success when all deletes succeed", async () => {
  const source = await readSource("features/catalog/catalog-manager.tsx");
  assert.match(source, /if \(failed\) setNotice\(\{[\s\S]*?error: true,[\s\S]*?else toast\.success\(t\("Deleted \{count\} selected records\."/);
});
