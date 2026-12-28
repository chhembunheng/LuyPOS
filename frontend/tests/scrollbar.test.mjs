import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const readSource = path => readFile(new URL(`../src/${path}`, import.meta.url), "utf8");

test("shared scrollbars style both axes and preserve native forced-color controls", async () => {
  const css = await readSource("app/globals.css");

  assert.match(css, /@media \(forced-colors: none\)/);
  assert.match(css, /::-webkit-scrollbar\s*\{\s*width:\s*10px;\s*height:\s*10px;/);
  assert.match(css, /::-webkit-scrollbar-thumb:horizontal\s*\{\s*min-width:/);
  assert.match(css, /::-webkit-scrollbar-thumb:vertical\s*\{\s*min-height:/);
  assert.match(css, /::-webkit-scrollbar-thumb:hover\s*\{\s*background-color:\s*var\(--scrollbar-thumb-hover\)/);
  assert.match(css, /::-webkit-scrollbar-thumb:active\s*\{\s*background-color:\s*var\(--scrollbar-thumb-active\)/);
  assert.match(css, /@supports not selector\(::-webkit-scrollbar\)[\s\S]*scrollbar-width:\s*thin;\s*scrollbar-color:\s*var\(--scrollbar-thumb\) transparent;/);
});

test("guest and workspace surfaces adapt the shared scrollbar palette", async () => {
  const [global, guest, sidebar, cashier] = await Promise.all([
    readSource("app/globals.css"),
    readSource("features/ordering/guest.css"),
    readSource("features/identity/workspace-sidebar.tsx"),
    readSource("features/billing/cashier-table-plan.tsx"),
  ]);

  assert.match(global, /--scrollbar-thumb:\s*light-dark\(/);
  assert.match(guest, /--scrollbar-thumb:\s*light-dark\(/);
  assert.match(global, /\.bg-brand\s*\{\s*--scrollbar-thumb:\s*var\(--brand-muted\)/);
  assert.match(sidebar, /\bbg-brand\b/);
  assert.doesNotMatch(guest, /scrollbar-(width|color):/);
  assert.doesNotMatch(cashier, /scrollbar-(width|color):/);
});
