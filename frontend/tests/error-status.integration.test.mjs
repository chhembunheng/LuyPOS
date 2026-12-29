import test from "node:test";
import assert from "node:assert/strict";
import { statusDetails } from "../src/features/errors/status.ts";
import { messages } from "../src/features/preferences/messages.ts";

const origin = process.env.LUYPOS_ERROR_TEST_ORIGIN ?? process.env.LUYPOS_FRONTEND_TEST_ORIGIN;

test("status screens render status-specific text and all three language controls", { skip: !origin }, async () => {
  for (const [code, detail] of Object.entries(statusDetails)) {
    const response = await fetch(new URL(`/status/${code}?from=%2Fproducts%3Fpage%3D2`, origin));
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.ok(html.includes(`data-error-status="${code}"`));
    assert.ok(html.includes(detail.title));
    assert.ok(html.includes("English") && html.includes("ខ្មែរ") && html.includes("简体中文"));
    if (detail.retry) assert.ok(html.includes('href="/products?page=2"'));
  }
  for (const locale of ["km", "zh"]) {
    const response = await fetch(new URL("/status/503", origin), { headers: { Cookie: `luypos-locale=${locale}` } });
    const html = await response.text();
    assert.match(html, new RegExp(`<html[^>]*lang="${locale}"`));
    assert.ok(html.includes(messages[statusDetails[503].title][locale]));
    assert.ok(html.includes(messages[statusDetails[503].description][locale]));
  }
  const missing = await fetch(new URL("/page-that-does-not-exist", origin));
  assert.equal(missing.status, 404);
  assert.ok((await missing.text()).includes('data-error-status="404"'));
});

test("page requests route upstream errors to the matching localized recovery screen", { skip: !process.env.LUYPOS_ERROR_TEST_ORIGIN }, async () => {
  for (const code of [400, 401, 403, 429, 500, 502, 503, 504]) {
    const response = await fetch(new URL("/products?page=2", origin), { redirect: "manual", headers: { Cookie: `luypos.employee=status-${code}` } });
    assert.equal(response.status, 307, `Expected a status redirect for API status ${code}`);
    const location = new URL(response.headers.get("location"), origin);
    assert.equal(location.pathname, `/status/${code}`);
    assert.equal(location.searchParams.get("from"), "/products?page=2");
    const screen = await fetch(location, { headers: { Cookie: "luypos-locale=km" } });
    const markup = await screen.text();
    assert.ok(markup.includes(messages[statusDetails[code].title].km));
    assert.ok(!markup.includes("Private upstream detail"));
  }
  for (const [credential, expected] of [["disconnect", 503], ["timeout", 504]]) {
    const response = await fetch(new URL("/products", origin), { redirect: "manual", headers: { Cookie: `luypos.employee=${credential}` } });
    assert.equal(response.status, 307);
    assert.equal(new URL(response.headers.get("location"), origin).pathname, `/status/${expected}`);
  }
});
