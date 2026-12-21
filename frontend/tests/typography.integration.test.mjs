import test from "node:test";
import assert from "node:assert/strict";

const origin = process.env.LUYPOS_FRONTEND_TEST_ORIGIN;

test("the Khmer sign-in page serves a local Hanuman font", {
  skip: !origin ? "Start a disposable frontend first." : false,
}, async () => {
  const page = await fetch(new URL("/login", origin), { headers: { Cookie: "luypos-locale=km" } });
  assert.equal(page.status, 200);
  const markup = await page.text();
  assert.match(markup, /<html[^>]*\blang="km"/);

  const paths = [...markup.matchAll(/href="([^"]+\.css(?:\?[^"]*)?)"/g)].map(match => match[1]);
  const styles = await Promise.all(paths.map(async path => {
    const response = await fetch(new URL(path, origin));
    assert.equal(response.status, 200);
    return response.text();
  }));
  const css = styles.join("\n");
  assert.match(css, /--font-sans:\s*["']?Hanuman["']?\s*,/);
  const fontPath = "/fonts/hanuman/hanuman-khmer.woff2";
  const face = css.match(/@font-face\s*\{[^}]*\/fonts\/hanuman\/hanuman-khmer\.woff2[^}]*\}/)?.[0];
  assert.ok(face, "The sign-in stylesheet declares the local Hanuman font.");
  assert.match(face, /unicode-range:\s*U\+1780-17FF\b/i);

  const font = await fetch(new URL(fontPath, origin));
  assert.equal(font.status, 200);
  assert.match(font.headers.get("content-type") ?? "", /^font\/woff2\b/i);
  assert.equal(Buffer.from(await font.arrayBuffer()).subarray(0, 4).toString("ascii"), "wOF2");
});
