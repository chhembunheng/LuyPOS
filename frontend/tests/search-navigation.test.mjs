import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const queryForms = [
  ["guest menu search", "app/(guest-ordering)/menu/page.tsx", "guestRoutes.menu"],
  ["variant product search", "app/(workspace)/variants/page.tsx", "route.page"],
  ["table filter form", "features/dining/tables-screen.tsx", "route.page"],
  ["order filter form", "features/ordering/staff-orders.tsx", "orderRoute.page"],
  ["expense filter form", "features/finance/expenses-screen.tsx", "financeRoutes.expenses"],
  ["shift history filter form", "features/finance/shifts-screen.tsx", "financeRoutes.shifts"],
  ["report filter form", "app/(workspace)/reports/page.tsx", "financeRoutes.reports"],
];

for (const [name, file, route] of queryForms) {
  test(`${name} uses client-side form navigation`, async () => {
    const source = await readFile(new URL(`../src/${file}`, import.meta.url), "utf8");
    assert.match(source, /import Form from "next\/form";/);
    const form = source.match(/<Form\b[^>]*>/)?.[0];
    assert.ok(form?.includes(`action={${route}}`));
    assert.doesNotMatch(form, /\b(?:method|encType|target|onSubmit)=/);
  });
}
