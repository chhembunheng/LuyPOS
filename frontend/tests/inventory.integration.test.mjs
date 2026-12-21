import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { inventoryProxyAllows } from "../src/features/inventory/routes.ts";
import { canOpenWorkspace, workspaces } from "../src/features/identity/access.ts";

test("inventory routes have independent grants and proxy methods", () => {
  const stock = { id: 9, username: "counter", role: "CUSTOM_STOCK", permissions: ["inventory.view"] };
  assert.deepEqual(workspaces.filter(workspace => canOpenWorkspace(stock, workspace)).map(workspace => workspace.href), ["/inventory"]);
  const owner = { ...stock, role: "OWNER" };
  assert.equal(workspaces.filter(workspace => canOpenWorkspace(owner, workspace)).some(workspace => workspace.href === "/purchases"), false);
  assert.equal(inventoryProxyAllows("inventory/movements", "GET"), true);
  assert.equal(inventoryProxyAllows("inventory/movements", "DELETE"), false);
  assert.equal(inventoryProxyAllows("purchases/10/receive", "POST"), true);
  assert.equal(inventoryProxyAllows("purchases/10/receive", "GET"), false);
  assert.equal(inventoryProxyAllows("suppliers/7", "DELETE"), true);
  assert.equal(inventoryProxyAllows("purchases/7", "DELETE"), false);
});

const origin = process.env.LUYPOS_FRONTEND_TEST_ORIGIN;
const username = process.env.LUYPOS_FRONTEND_TEST_OWNER;
const password = process.env.LUYPOS_FRONTEND_TEST_PASSWORD;

test("staff read low stock, receive a supplier purchase, and see the shared stock ledger", {
  skip: !origin || !username || !password ? "Start disposable frontend and API servers first." : false,
  timeout: 40000,
}, async () => {
  const nonce = randomUUID().slice(0, 8);
  const request = (path, method = "GET", body, cookie) => fetch(new URL(path, origin), {
    method, redirect: "manual",
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(method !== "GET" ? { Origin: origin, "Content-Type": "application/json" } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  async function post(path, body, cookie, status = 201) {
    const result = await request(path, "POST", body, cookie);
    assert.equal(result.status, status, path + ": " + await result.clone().text());
    return result;
  }
  const login = await post("/api/auth/login", { username, password }, undefined, 200);
  const owner = login.headers.get("set-cookie").split(";")[0];
  const create = async (path, body, status) => (await post("/api/restaurant/" + path, body, owner, status)).json();
  const product = await create("products", {
    sku: "INV-" + nonce, name: "Juice " + nonce, unitPrice: 2, costPrice: 1,
    quantityOnHand: 2, reorderLevel: 2,
    catalog: { stationId: 2, stockTrackingMode: "DIRECT", productType: "DRINK", displayOrder: 0, modifierGroupIds: [], isFeatured: false },
  });
  const stock = await request("/inventory?lowStock=true&search=" + nonce, "GET", undefined, owner);
  assert.equal(stock.status, 200);
  assert.match(await stock.text(), new RegExp("Juice " + nonce));
  const supplier = await create("suppliers", { code: "S-" + nonce, name: "Delivery " + nonce });
  const draft = await create("purchases", { requestKey: randomUUID(), supplierId: supplier.id, reference: nonce,
    purchaseDate: "2026-12-20", items: [{ productId: product.id, quantity: 3, unitCost: 2 }] });
  const list = await request("/purchases?search=" + nonce, "GET", undefined, owner);
  assert.equal(list.status, 200);
  assert.match(await list.text(), new RegExp(draft.number));
  const purchase = await request("/purchases/" + draft.id, "GET", undefined, owner);
  assert.equal(purchase.status, 200);
  assert.match(await purchase.text(), /Receive purchase/);
  await create("purchases/" + draft.id + "/receive", { revision: draft.revision }, 200);
  const movement = await request("/inventory/movements?productId=" + product.id + "&kind=PURCHASE", "GET", undefined, owner);
  assert.equal(movement.status, 200);
  assert.match(await movement.text(), new RegExp("Juice " + nonce));
  const removed = await create("inventory/adjustments", { requestKey: randomUUID(), productId: product.id,
    kind: "EXPIRED", quantityChange: -1, reason: "Sample removed" });
  assert.equal(removed.movement.balanceAfter, 4);
  assert.equal((await request("/api/restaurant/inventory", "GET")).status, 401);
});

