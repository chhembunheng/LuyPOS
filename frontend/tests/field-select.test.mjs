import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

test("frontend dropdowns use shadcn select components throughout application source", async () => {
  const root = new URL("../src/", import.meta.url);
  const entries = await readdir(root, { recursive: true });
  for (const path of entries.filter(path => /\.[jt]sx$/.test(path))) {
    const source = await readFile(new URL(path.replaceAll("\\", "/"), root), "utf8");
    assert.doesNotMatch(source, /<(?:select|option)\b/, path);
  }
});
