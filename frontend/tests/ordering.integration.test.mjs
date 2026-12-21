import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";

const origin = process.env.LUYPOS_FRONTEND_TEST_ORIGIN;
const username = process.env.LUYPOS_FRONTEND_TEST_OWNER;
const password = process.env.LUYPOS_FRONTEND_TEST_PASSWORD;

test("two QR guests see the same bill, while order history and staff actions are scoped", {
  skip: !origin || !username || !password ? "Start a disposable frontend and API first." : false,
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
    const response = await request(path, "POST", body, cookie);
    assert.equal(response.status, status, `${path}: ${await response.clone().text()}`);
    return response;
  }

  const owner = (await post("/api/auth/login", { username, password }, undefined, 200)).headers.get("set-cookie").split(";")[0];
  const create = async (resource, body) => (await post(`/api/restaurant/${resource}`, body, owner)).json();
  const area = await create("dining-areas", { name: `Ordering area ${suffix}`, displayOrder: 0 });
  const table = await create("tables", { number: `O${suffix}`, displayName: "Ordering table", seatCapacity: 4, diningAreaId: area.id });
  const product = await create("products", { sku: `ORDER-${suffix}`, name: `Latte ${suffix}`, unitPrice: 4.5, costPrice: 1.25,
    quantityOnHand: 0, reorderLevel: 0 });
  const issued = await create(`tables/${table.id}/sessions`, {});
  const qr = await (await request(`/api/restaurant/tables/${table.id}/qr`, "GET", undefined, owner)).json();
  const qrToken = new URL(qr.url).pathname.split("/").at(-1);
  assert.equal((await request("/menu")).status, 307);

  const guestCookie = async () => (await post(`/api/guest/tables/${qrToken}/join`, { pin: issued.pin }))
    .headers.get("set-cookie").split(";")[0];
  const one = await guestCookie();
  const two = await guestCookie();
  assert.notEqual(one, two);
  const menu = await request(`/menu?search=${suffix}`, "GET", undefined, one);
  assert.equal(menu.status, 200);
  assert.match(await menu.text(), new RegExp(`Latte ${suffix}`));
  const detail = await request(`/menu/${product.id}`, "GET", undefined, one);
  assert.equal(detail.status, 200);
  assert.match(await detail.text(), /Add to cart/);
  assert.match(await (await request("/cart", "GET", undefined, one)).text(), /Your cart/);

  const items = [{ productId: product.id, variantId: null, quantity: 2, modifierIds: [], instructions: "Separate cups" }];
  const quote = await (await post("/api/guest/orders/quote", { items }, one, 200)).json();
  const payload = { idempotencyKey: randomUUID(), quoteVersion: quote.version, items };
  const order = await (await post("/api/guest/orders", payload, one)).json();
  const replay = await (await post("/api/guest/orders", payload, one, 200)).json();
  assert.equal(replay.id, order.id);
  assert.equal(order.amounts.total, 9);
  assert.match(await (await request("/my-orders", "GET", undefined, one)).text(), /Separate cups/);
  assert.doesNotMatch(await (await request("/my-orders", "GET", undefined, two)).text(), /Separate cups/);
  const bill = await (await request("/api/guest/bill", "GET", undefined, two)).json();
  assert.equal(bill.amounts.total, 9);
  assert.doesNotMatch(JSON.stringify(bill), /Separate cups|guestId|unitCost/);
  assert.match(await (await request("/table-bill", "GET", undefined, two)).text(), /Request bill/);
  assert.match(await (await request(`/orders?sessionId=${issued.session.id}`, "GET", undefined, owner)).text(), /Separate cups/);
  assert.equal((await request("/api/restaurant/orders", "GET", undefined, two)).status, 401);
  assert.equal((await request("/api/guest/orders", "GET", undefined, owner)).status, 401);
  const requested = await post("/api/guest/bill/request", {}, two, 200);
  assert.equal((await requested.json()).status, "BILL_REQUESTED");
});
