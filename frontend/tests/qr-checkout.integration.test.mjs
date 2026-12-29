import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";

const origin = process.env.LUYPOS_FRONTEND_TEST_ORIGIN;
const username = process.env.LUYPOS_FRONTEND_TEST_OWNER;
const password = process.env.LUYPOS_FRONTEND_TEST_PASSWORD;

test("printed QR opens a table, routes orders to assigned staff, serves, pays and automatically releases the table", {
  skip: !origin || !username || !password ? "Start a disposable frontend and API first." : false,
  timeout: 120000,
}, async t => {
  const suffix = randomBytes(4).toString("hex");
  async function request(path, method = "GET", body, cookie, status = 200) {
    const response = await fetch(new URL(path, origin), {
      method, redirect: "manual",
      headers: {
        ...(cookie ? { Cookie: cookie } : {}),
        ...(method !== "GET" ? { Origin: origin, "Content-Type": "application/json" } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    assert.equal(response.status, status, `${method} ${path}: ${await response.clone().text()}`);
    return response;
  }
  async function login(name, secret) {
    const response = await request("/api/auth/login", "POST", { username: name, password: secret });
    return response.headers.getSetCookie().find(value => value.startsWith("luypos.employee=")).split(";")[0];
  }
  const owner = await login(username, password);
  const api = "/api/restaurant/";
  const read = async (path, cookie = owner) => (await request(path, "GET", undefined, cookie)).json();
  const create = async (path, body, cookie = owner, status = 201) =>
    (await request(api + path, "POST", body, cookie, status)).json();
  const settings = await read(api + "settings");
  await request(api + "settings", "PUT", { ...settings, autoConfirmOrders: true, currency: "USD",
    taxPercent: 0, serviceChargePercent: 0, enabledLanguages: ["en", "km", "zh"] }, owner);

  async function employee(label, permissions) {
    const role = await create("roles", { name: `${label} ${suffix}`, permissions });
    const secret = randomBytes(18).toString("hex");
    const user = await create("employees", { username: `${label}-${suffix}`, email: `${label}-${suffix}@example.test`,
      password: secret, role: role.code, permissions: [] });
    return { id: user.id, cookie: await login(user.username, secret) };
  }
  const cook = await employee("cook", ["kitchen.view", "kitchen.prepare", "kitchen.ready"]);
  const bartender = await employee("bar", ["bar.view", "bar.prepare", "bar.ready"]);
  const waiter = await employee("waiter", ["order.view", "order.serve", "service.view"]);
  const cashier = await employee("cashier", ["table.view", "table.close", "order.view", "payment.view", "payment.create", "discount.apply"]);
  await request(api + "stations/1/employees", "PUT", { employeeIds: [cook.id] }, owner);
  await request(api + "stations/2/employees", "PUT", { employeeIds: [bartender.id] }, owner);
  const area = await create("dining-areas", { name: `Workflow ${suffix}`, displayOrder: 0 });
  const table = await create("tables", { diningAreaId: area.id, number: `FULL${suffix}`, displayName: "Workflow table", seatCapacity: 4 });
  async function product(name, stationId, price, quantity) {
    return create("products", { sku: `${name}-${suffix}`, name: `${name} ${suffix}`, unitPrice: price, costPrice: 1,
      quantityOnHand: quantity, reorderLevel: 0, catalog: { stationId, productType: "OTHER", stockTrackingMode: "DIRECT",
        modifierGroupIds: [], displayOrder: 0, isFeatured: false } });
  }
  const food = await product("Rice", 1, 4, 10);
  const drink = await product("Tea", 2, 2, 10);
  const tablePath = api + `tables/${table.id}`;
  const qr = await read(tablePath + "/qr");
  const printedQr = await request(tablePath + "/qr/png", "GET", undefined, owner);
  assert.equal(printedQr.headers.get("content-type"), "image/png");
  const scan = new URL(qr.url).pathname;
  const token = scan.split("/").at(-1);
  const menuPath = (await request(scan, "GET", undefined, undefined, 307)).headers.get("location");
  const menu = await request(menuPath);
  const menuMarkup = await menu.text();
  assert.match(menuMarkup, new RegExp(food.name));
  assert.match(menuMarkup, /Call waiter/);
  assert.match(menuMarkup, /aria-label="Guest navigation"/);
  assert.match(await (await request(`/menu/${food.id}?tableQr=${token}`)).text(), /Add to cart/);
  assert.match(await (await request(`/cart?tableQr=${token}`)).text(), /Your cart/);
  assert.equal((await read(tablePath)).state, "AVAILABLE");
  t.diagnostic("QR scan and menu browsing: table AVAILABLE");

  const items = [{ productId: food.id, quantity: 2, variantId: null, modifierIds: [], instructions: "Less salt" },
    { productId: drink.id, quantity: 1, variantId: null, modifierIds: [], instructions: "No ice" }];
  const path = `/api/guest/tables/${token}/orders`;
  const quote = await (await request(path + "/quote", "POST", { items })).json();
  assert.equal((await read(tablePath)).state, "AVAILABLE");
  assert.equal(quote.amounts.total, 10);
  const payload = { credential: randomBytes(32).toString("hex").toUpperCase(),
    order: { idempotencyKey: randomUUID(), quoteVersion: quote.version, items } };
  const placed = await request(path, "POST", payload, undefined, 201);
  const guest = placed.headers.getSetCookie().find(value => value.startsWith("luypos.guest=")).split(";")[0];
  const order = await placed.json();
  assert.equal(order.status, "CONFIRMED");
  const occupied = await read(tablePath);
  assert.equal(occupied.state, "OCCUPIED");
  const session = occupied.session.id;
  const replay = await (await request(path, "POST", payload)).json();
  assert.equal(replay.id, order.id);
  assert.equal((await read(tablePath)).session.id, session);
  assert.equal((await read(api + `products/${food.id}`)).quantityOnHand, 8);
  assert.equal((await read(api + `products/${drink.id}`)).quantityOnHand, 9);
  t.diagnostic("First order automatically confirmed and table OCCUPIED; stock 10→8 rice, 10→9 tea; replay did not duplicate");

  const kitchen = await read(api + "preparation/kitchen", cook.cookie);
  const bar = await read(api + "preparation/bar", bartender.cookie);
  assert.equal(kitchen.items.filter(item => item.orderId === order.id).length, 1);
  assert.equal(bar.items.filter(item => item.orderId === order.id).length, 1);
  const kitchenItem = kitchen.items.find(item => item.orderId === order.id);
  const barItem = bar.items.find(item => item.orderId === order.id);
  assert.equal(kitchenItem.name, food.name);
  assert.equal(barItem.name, drink.name);
  await request(api + "preparation/bar", "GET", undefined, cook.cookie, 403);
  assert.match(await (await request("/kitchen", "GET", undefined, cook.cookie)).text(), new RegExp(food.name));
  assert.match(await (await request("/bar", "GET", undefined, bartender.cookie)).text(), new RegExp(drink.name));
  const guestOrder = async () => (await read("/api/guest/orders", guest)).items.find(item => item.id === order.id);
  for (const [queue, employee, item] of [["kitchen", cook, kitchenItem], ["bar", bartender, barItem]]) {
    await request(api + `preparation/${queue}/stations/${item.stationId}/items/${item.id}/prepare`, "POST", {}, employee.cookie, 204);
  }
  assert.equal((await guestOrder()).status, "PREPARING");
  for (const [queue, employee, item] of [["kitchen", cook, kitchenItem], ["bar", bartender, barItem]]) {
    await request(api + `preparation/${queue}/stations/${item.stationId}/items/${item.id}/ready`, "POST", {}, employee.cookie, 204);
  }
  assert.equal((await guestOrder()).status, "READY");
  assert.match(await (await request("/waiter", "GET", undefined, waiter.cookie)).text(), /Mark served/);
  for (const item of [kitchenItem, barItem]) {
    await request(api + `orders/${order.id}/items/${item.id}/serve`, "POST", {}, waiter.cookie, 204);
  }
  assert.equal((await guestOrder()).status, "SERVED");
  t.diagnostic("Assigned kitchen/bar employees prepared and marked items READY; waiter served; customer sees SERVED");

  const requested = await (await request("/api/guest/bill/request", "POST", {}, guest)).json();
  assert.equal(requested.status, "BILL_REQUESTED");
  assert.match(await (await request("/my-orders", "GET", undefined, guest)).text(), /Cancel bill request/);
  const cancelled = await (await request("/api/guest/bill/cancel", "POST", {}, guest)).json();
  assert.equal(cancelled.status, "OPEN");
  assert.equal((await read(tablePath)).state, "OCCUPIED");
  assert.equal((await (await request("/api/guest/bill/request", "POST", {}, guest)).json()).status, "BILL_REQUESTED");
  const pendingBill = (await read(api + "service-requests")).find(entry => entry.kind === "BILL" && entry.tableNumber === table.number);
  assert.ok(pendingBill);
  await request(api + `service-requests/${pendingBill.id}/cancel`, "POST", {}, owner, 204);
  assert.equal((await read(tablePath)).state, "OCCUPIED");
  assert.equal((await (await request("/api/guest/bill/request", "POST", {}, guest)).json()).status, "BILL_REQUESTED");
  t.diagnostic("Guest and staff cancelled bill requests; table reopened and repeated request succeeded");
  const invoice = await create(`invoices/sessions/${session}`, { discount: 0, discountPercent: 10, discountReason: "Promotion" }, cashier.cookie, 200);
  assert.equal(invoice.total, 9);
  assert.equal(invoice.discount, 1);
  const paymentMarkup = await (await request(`/invoices/${invoice.id}`, "GET", undefined, cashier.cookie)).text();
  assert.match(paymentMarkup, /Full payment/);
  assert.match(paymentMarkup, /Partial payment/);
  assert.match(paymentMarkup, /Confirm payment/);
  assert.doesNotMatch(paymentMarkup, /Apply payment to/);
  await request("/api/guest/bill/cancel", "POST", {}, guest, 409);
  const paymentPath = `invoices/${invoice.id}/payments`;
  const payment = { method: "CASH_USD", scope: "TABLE", amount: 4, received: 4, requestKey: randomUUID() };
  const partial = await create(paymentPath, payment, cashier.cookie, 200);
  assert.equal(partial.invoice.balance, 5);
  assert.equal(partial.invoice.checkedOutAt, null);
  assert.notEqual((await read(tablePath)).state, "AVAILABLE");
  assert.equal((await read("/api/guest/bill", guest)).balance, 5);
  t.diagnostic("10% promotion discount: $10 → $9; partial payment $4, balance $5, table remains open");
  const finalPayment = { ...payment, amount: 5, received: 5, requestKey: randomUUID() };
  const settled = await create(paymentPath, finalPayment, cashier.cookie, 200);
  assert.equal(settled.invoice.balance, 0);
  assert.equal(settled.invoice.state, "PAID");
  assert.ok(settled.invoice.checkedOutAt, "Full payment must automatically check out without calling a checkout endpoint");
  assert.equal((await read(tablePath)).state, "AVAILABLE");
  assert.equal((await read(tablePath)).session, null);
  assert.equal((await read(api + `orders/${order.id}`)).status, "COMPLETED");
  await request("/api/guest/session", "GET", undefined, guest, 401);
  const repeatedPayment = await create(paymentPath, finalPayment, cashier.cookie, 200);
  assert.equal(repeatedPayment.replayed, true);
  assert.equal(repeatedPayment.invoice.payments.length, 2);
  const receipt = await request(`/invoices/${invoice.id}/receipt`, "GET", undefined, cashier.cookie);
  assert.match(await receipt.text(), new RegExp(invoice.number));
  t.diagnostic("Final $5 payment: PAID, balance $0, order COMPLETED, table AVAILABLE, previous guest session expired, receipt available");

  const nextQuote = await (await request(path + "/quote", "POST", { items })).json();
  const nextPayload = { credential: randomBytes(32).toString("hex").toUpperCase(),
    order: { idempotencyKey: randomUUID(), quoteVersion: nextQuote.version, items } };
  await request(path, "POST", nextPayload, undefined, 201);
  assert.notEqual((await read(tablePath)).session.id, session);
  t.diagnostic("Same printed QR reused successfully for a new dining session");
});
