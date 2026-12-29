import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = path => readFile(new URL(`../src/${path}`, import.meta.url), "utf8");

test("menu management uses the full workspace width and a flexible scrollable hierarchy", async () => {
  const [editor, shell] = await Promise.all([source("features/identity/menu-order-editor.tsx"), source("features/identity/workspace-shell.tsx")]);
  assert.match(editor, /<section className="flex w-full min-w-0 .*flex-col/);
  assert.match(editor, /<div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card"/);
  assert.match(editor, /ref=\{scroll\} className="[^"]*flex-1 overflow-y-auto[^"]*md:max-h-none md:min-h-0"/);
  assert.match(shell, /const fullWidth = pathname === menuManagementRoute/);
  assert.match(shell, /<main id="workspace-content" className=\{cn\([^\n]+!fullWidth && "max-w-\[96rem\]"/);
});
