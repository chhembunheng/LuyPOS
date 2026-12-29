import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";

const origin = process.env.LUYPOS_FRONTEND_TEST_ORIGIN;
const username = process.env.LUYPOS_FRONTEND_TEST_OWNER;
const password = process.env.LUYPOS_FRONTEND_TEST_PASSWORD;

test("workspace branch selection, single table QR and takeaway work through the same-origin proxy", {
  skip: !origin || !username || !password ? "Start a disposable frontend and API first." : false,
  timeout: 90000,
}, async () => {
  const suffix = randomBytes(4).toString("hex");
  const request = (path, method = "GET", body, cookie) => fetch(new URL(path, origin), {
    method, redirect: "manual", headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(method !== "GET" ? { Origin: origin, "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  async function post(path, body, cookie, status = 201) {
    const result = await request(path, "POST", body, cookie);
    assert.equal(result.status, status, `${path}: ${await result.clone().text()}`);
    return result;
  }
  const login = await post("/api/auth/login", { username, password }, undefined, 200);
  const owner = login.headers.getSetCookie().find(cookie => cookie.startsWith("luypos.employee=")).split(";")[0];
  const branch = await (await post("/api/restaurant/branches", { code: `B${suffix}`, name: `Branch ${suffix}`, isActive: true }, owner)).json();
  const selected = await post("/api/auth/branch", { branchId: branch.id }, owner, 204);
  const cookie = `${owner}; ${selected.headers.getSetCookie()[0].split(";")[0]}`;
  const branchPage = await request("/branches", "GET", undefined, cookie);
  assert.equal(branchPage.status, 200);
  assert.match(await branchPage.text(), new RegExp(`Branch ${suffix}`));
  const area = await (await post("/api/restaurant/dining-areas", { name: `Dining ${suffix}`, displayOrder: 0 }, cookie)).json();
  const table = await (await post("/api/restaurant/tables", {
    number: `QR${suffix}`, displayName: "QR table", seatCapacity: 4, diningAreaId: area.id,
  }, cookie)).json();
  const product = await (await post("/api/restaurant/products", {
    sku: `MVP-${suffix}`, name: `QR Coffee ${suffix}`, unitPrice: 3, costPrice: 1, quantityOnHand: 0, reorderLevel: 0,
  }, cookie)).json();
  assert.equal((await request(`/api/restaurant/products/${product.id}`, "GET", undefined, owner)).status, 404);
  const qr = await (await request(`/api/restaurant/tables/${table.id}/qr`, "GET", undefined, cookie)).json();
  const path = new URL(qr.url).pathname;
  const token = path.split("/").at(-1);
  const menu = await request((await request(path)).headers.get("location"));
  assert.equal(menu.status, 200);
  assert.match(await menu.text(), new RegExp(`QR Coffee ${suffix}`));
  assert.match(await (await request(`/menu/${product.id}?tableQr=${token}`)).text(), /Add to cart/);
  assert.match(await (await request(`/cart?tableQr=${token}`)).text(), /Your cart/);
  const items = [{ productId: product.id, variantId: null, quantity: 2, modifierIds: [], instructions: null }];
  const orderPath = `/api/guest/tables/${token}/orders`;
  const quote = await (await post(orderPath + "/quote", { items }, undefined, 200)).json();
  assert.equal((await (await request(`/api/restaurant/tables/${table.id}`, "GET", undefined, cookie)).json()).state, "AVAILABLE");
  const payload = { credential: randomBytes(32).toString("hex").toUpperCase(),
    order: { idempotencyKey: randomUUID(), quoteVersion: quote.version, items } };
  const placed = await post(orderPath, payload);
  const guest = placed.headers.getSetCookie().find(value => value.startsWith("luypos.guest=")).split(";")[0];
  const order = await placed.json();
  assert.equal(Object.hasOwn(order, "credential"), false);
  assert.equal((await (await post(orderPath, payload, undefined, 200)).json()).id, order.id);
  assert.equal((await (await request(`/api/restaurant/tables/${table.id}`, "GET", undefined, cookie)).json()).state, "OCCUPIED");
  assert.equal((await (await request("/api/guest/bill", "GET", undefined, guest)).json()).orderCount, 1);
  assert.doesNotMatch((await request(path, "GET", undefined, guest)).headers.get("location"), /tableQr/);
  const takeaway = await (await post("/api/restaurant/pos/takeaways", {}, cookie)).json();
  assert.equal(takeaway.session.tableId, null);
  const takeaways = await (await request("/api/restaurant/pos/takeaways", "GET", undefined, cookie)).json();
  assert.ok(takeaways.items.some(item => item.session.id === takeaway.session.id));
});
