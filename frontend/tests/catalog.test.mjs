import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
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

test("each demo catalog product has a bundled WebP photo", async () => {
  const seedScript = await readFile(new URL("../../backend/scripts/seed-demo.ps1", import.meta.url), "utf8");
  const productRows = seedScript.match(/\$menu = @\(([\s\S]*?)\r?\n\s*\)/)?.[1] ?? "";
  const expected = Array.from(productRows.matchAll(/\bcode = '([A-Z0-9-]+)'/g), ([, code]) => `${code.toLowerCase()}.webp`);
  assert.ok(expected.length > 0);

  const photos = new URL("../public/images/products/", import.meta.url);
  const files = (await readdir(photos)).filter(name => name.endsWith(".webp"));
  assert.deepEqual(files.sort(), expected.sort());
  for (const file of files) {
    const contents = await readFile(new URL(file, photos));
    assert.equal(contents.subarray(0, 4).toString(), "RIFF", file);
    assert.equal(contents.subarray(8, 12).toString(), "WEBP", file);
  }
});
