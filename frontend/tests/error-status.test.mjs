import test from "node:test";
import assert from "node:assert/strict";
import { errorStatus, networkErrorStatus, safeReturnPath, statusDetails, statusPagePath } from "../src/features/errors/status.ts";
import { messages } from "../src/features/preferences/messages.ts";

test("every error screen has distinct status copy translated in Khmer and Chinese", () => {
  for (const [code, detail] of Object.entries(statusDetails)) {
    assert.equal(errorStatus(code), Number(code));
    assert.ok(detail.title && detail.description);
    for (const key of [detail.title, detail.description, "Status code", "Go to dashboard", "Go back", "Try again", "Sign in"]) {
      assert.ok(messages[key]?.km, `Missing Khmer translation for ${key}`);
      assert.ok(messages[key]?.zh, `Missing Chinese translation for ${key}`);
    }
  }
  assert.equal(errorStatus(999), 500);
  assert.equal(errorStatus(Symbol()), 500);
  assert.equal(networkErrorStatus(new DOMException("Timed out", "TimeoutError")), 504);
  assert.equal(networkErrorStatus(new TypeError("Network failed")), 503);
});

test("retry paths remain on the current application and keep legitimate filters", () => {
  assert.equal(safeReturnPath("/products?page=2&search=coffee&_rsc=nonce"), "/products?page=2&search=coffee");
  assert.equal(statusPagePath(503, "/products?page=2"), "/status/503?from=%2Fproducts%3Fpage%3D2");
  for (const unsafe of ["https://example.com", "//example.com", "/\\example.com", "/a/..//example.com", "/status/503", "/api/auth/login", "/_next/static/file.js", "/\nexample.com"]) {
    assert.equal(safeReturnPath(unsafe), undefined);
    assert.equal(statusPagePath(503, unsafe), "/status/503");
  }
});
