import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { billingProxyAllows } from "../src/features/billing/routes.ts";

test("the POS proxy accepts declared routes and rejects unrecognized methods and paths", () => {
  assert.ok(billingProxyAllows("pos/sessions/12/orders", "POST"));
  assert.ok(billingProxyAllows("pos/takeaways", "GET"));
  assert.ok(billingProxyAllows("pos/takeaways", "POST"));
  assert.equal(billingProxyAllows("pos/takeaways", "DELETE"), false);
  assert.ok(billingProxyAllows("invoices/4/payments/1/refund-quote", "GET"));
  assert.ok(billingProxyAllows("invoices/4/payments/1/refunds", "POST"));
  assert.equal(billingProxyAllows("invoices/4/payments/1/refunds", "GET"), false);
  assert.equal(billingProxyAllows("invoices/4/checkout", "DELETE"), false);
  assert.equal(billingProxyAllows("pos/sessions/12/export", "GET"), false);
});

const origin = process.env.LUYPOS_FRONTEND_TEST_ORIGIN;
const username = process.env.LUYPOS_FRONTEND_TEST_OWNER;
const password = process.env.LUYPOS_FRONTEND_TEST_PASSWORD;

test("cashier confirms, splits, prints and checks out a manual order through the same-origin proxy", {
  skip: !origin || !username || !password ? "Start a disposable frontend and API first." : false,
  timeout: 40000,
}, async () => {
  const suffix = randomUUID().slice(0, 8);
  const request = (path, method, body, cookie) => fetch(new URL(path, origin), {
    method,
    redirect: "manual",
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(method !== "GET" ? { Origin: origin, "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  async function post(path, body, cookie, status) {
    const response = await request(path, "POST", body, cookie);
    assert.equal(response.status, status, path + ": " + await response.clone().text());
    return response;
  }
  const login = await post("/api/auth/login", { username, password }, undefined, 200);
  const owner = login.headers.get("set-cookie").split(";")[0];
  const create = async (path, body, code = 201) => (await post("/api/restaurant/" + path, body, owner, code)).json();
  const area = await create("dining-areas", { name: "Cashier area " + suffix, displayOrder: 0 });
  const table = await create("tables", { diningAreaId: area.id, number: "P" + suffix, displayName: "Counter table", seatCapacity: 4 });
  const terrace = await create("dining-areas", { name: "Terrace " + suffix, displayOrder: 1 });
  const available = await create("tables", { diningAreaId: terrace.id, number: "T" + suffix, displayName: "Terrace table", seatCapacity: 2 });
  const seat = await create("tables/" + table.id + "/sessions", {});
  const qr = await (await request("/api/restaurant/table-sessions/" + seat.id + "/ordering-qr", "GET", undefined, owner)).json();
  const guestLogin = await post("/api/guest/seatings/" + new URL(qr.url).pathname.split("/").at(-1) + "/join", undefined, undefined, 201);
  const guest = guestLogin.headers.get("set-cookie").split(";")[0];
  const sku = "CASHIER-" + suffix;
  const product = await create("products", {
    sku, name: "Counter tea " + suffix, unitPrice: 3, reorderLevel: 0, quantityOnHand: 0,
    catalog: { stationId: 2, productType: "DRINK", stockTrackingMode: "NONE", modifierGroupIds: [], displayOrder: 0, isFeatured: false },
  });
  const pos = await request("/pos", "GET", undefined, owner);
  assert.equal(pos.status, 200);
  const posMarkup = await pos.text();
  assert.match(posMarkup, /Cashier POS/);
  assert.match(posMarkup, /Choose a table/);
  assert.match(posMarkup, /role="group" aria-label="Dining area"/);
  assert.match(posMarkup, new RegExp(`<h3[^>]*>Terrace ${suffix}</h3>`));
  assert.match(posMarkup, new RegExp(`aria-label="Table ${table.number}, Occupied, 4 seats"`));
  assert.match(posMarkup, new RegExp(`aria-label="Table ${available.number}, Available, 2 seats"`));
  assert.match(posMarkup, /<button[^>]*aria-label="Fullscreen"[^>]*aria-pressed="false"/);
  const items = [{ productId: product.id, variantId: null, quantity: 2, modifierIds: [], instructions: "Warm only" }];
  const root = "pos/sessions/" + seat.id;
  const quote = await create(root + "/quote", { items }, 200);
  const order = await create(root + "/orders", { items, idempotencyKey: randomUUID(), quoteVersion: quote.version });
  assert.equal(order.source, "STAFF_POS");
  await create("orders/" + order.id + "/confirm", {}, 200);
  const ticket = await request("/preparation-ticket/" + order.id + "?queue=bar&station=2", "GET", undefined, owner);
  assert.equal(ticket.status, 200);
  assert.match(await ticket.text(), /Warm only/);
  await post("/api/restaurant/preparation/bar/stations/2/orders/" + order.id + "/ready", {}, owner, 204);
  await post("/api/restaurant/orders/" + order.id + "/items/" + order.items[0].id + "/serve", {}, owner, 204);

  const bill = await create("invoices/sessions/" + seat.id, { discount: 0 }, 200);
  const id = "invoices/" + bill.id;
  const payment = { method: "CASH_USD", scope: "TABLE", received: bill.total, requestKey: randomUUID(), equalParts: 2 };
  const first = await create(id + "/payments", payment, 200);
  assert.equal(first.invoice.state, "PARTIALLY_PAID");
  assert.equal(first.payment.amount, bill.total / 2);
  assert.equal((await create(id + "/payments", payment, 200)).replayed, true);
  const guestBill = await (await request("/api/guest/bill", "GET", undefined, guest)).json();
  assert.equal(guestBill.balance, first.invoice.balance);
  assert.equal((await request("/api/restaurant/" + id, "GET", undefined, guest)).status, 401);

  await create(id + "/payments", { ...payment, equalParts: null, received: first.invoice.balance, requestKey: randomUUID() }, 200);
  assert.ok((await create(id + "/checkout", {}, 200)).checkedOutAt);
  const receipt = await request("/" + id + "/receipt?payment=" + first.payment.id, "GET", undefined, owner);
  assert.equal(receipt.status, 200);
  const markup = await receipt.text();
  assert.match(markup, /Payment receipt/);
  assert.match(markup, /src="\/brand\/receipt-black\.svg"/);
  assert.match(markup, /alt="LuyPOS — លុយ ភី អូ អេស"/);
  const checkoutReceipt = await request("/" + id + "/receipt", "GET", undefined, owner);
  assert.equal(checkoutReceipt.status, 200);
  assert.match(await checkoutReceipt.text(), /src="\/brand\/receipt-black\.svg"/);
  assert.match(markup, /Paper width/);
  assert.match(markup, /data-paper="80"/);
  const stylesheets = [...new Set([...markup.matchAll(/href="([^"]+\.css(?:\?[^"]*)?)"/g)]
    .map(match => match[1].replaceAll("&amp;", "&")))];
  const printStyles = await Promise.all(stylesheets.map(async path => {
    const response = await request(path, "GET", undefined, owner);
    assert.equal(response.status, 200);
    return response.text();
  }));
  const css = printStyles.join("\n");
  assert.ok(/width:\s*58mm/.test(css) && /width:\s*80mm/.test(css),
    "The receipt serves print styles for both paper widths.");
  assert.match(markup, new RegExp(bill.number));
  assert.equal((await request("/api/guest/session", "GET", undefined, guest)).status, 401);
});

