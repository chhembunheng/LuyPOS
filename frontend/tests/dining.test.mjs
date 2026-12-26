import test from "node:test";
import assert from "node:assert/strict";
import { diningProxyAllows, qrTokenPattern } from "../src/features/dining/routes.ts";
import { canOpenWorkspace, workspaces } from "../src/features/identity/access.ts";

test("the dining proxy forwards only expected staff routes and methods", () => {
  assert.equal(diningProxyAllows("dining-areas", "POST"), true);
  assert.equal(diningProxyAllows("tables/8/qr/png", "GET"), true);
  assert.equal(diningProxyAllows("tables/8/qr/png", "POST"), false);
  assert.equal(diningProxyAllows("table-sessions/10/merge", "POST"), true);
  assert.equal(diningProxyAllows("table-sessions/10/ordering-qr", "GET"), true);
  assert.equal(diningProxyAllows("table-sessions/10/ordering-qr/png", "GET"), true);
  assert.equal(diningProxyAllows("table-sessions/10/ordering-qr/png", "POST"), false);
  assert.equal(diningProxyAllows("table-sessions/10/pin", "POST"), false);
  assert.equal(diningProxyAllows("table-sessions/10/merge", "GET"), false);
  assert.equal(diningProxyAllows("tables/../guest", "GET"), false);
  assert.equal(diningProxyAllows("guest/session", "GET"), false);
});

test("dining area's navigation is independent from tables and public QR identifiers are opaque", () => {
  const viewer = { id: 2, username: "floor", role: "CUSTOM_example", permissions: ["table.view"] };
  assert.deepEqual(workspaces.filter(workspace => canOpenWorkspace(viewer, workspace)).map(({ href }) => href), ["/tables"]);
  const cashier = { ...viewer, permissions: ["table.view", "payment.view"] };
  assert.deepEqual(workspaces.filter(workspace => canOpenWorkspace(cashier, workspace)).map(({ href }) => href), ["/tables", "/pos", "/invoices"]);
  assert.equal(qrTokenPattern.test("8"), false);
  assert.equal(qrTokenPattern.test("Ab01_-9Z".repeat(4)), true);
  assert.equal(qrTokenPattern.test("Ab01_-9Z".repeat(4) + "/x"), false);
});
