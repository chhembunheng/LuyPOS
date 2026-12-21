import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { HubConnectionBuilder, HttpTransportType, LogLevel } from "@microsoft/signalr";

const origin = process.env.LUYPOS_FRONTEND_TEST_ORIGIN;
const username = process.env.LUYPOS_FRONTEND_TEST_OWNER;
const password = process.env.LUYPOS_FRONTEND_TEST_PASSWORD;

test("SignalR delivers fulfillment and service changes only to authorized workspaces", {
  skip: !origin || !username || !password ? "Start a disposable frontend and API first." : false,
  timeout: 45000,
}, async () => {
  const suffix = randomBytes(4).toString("hex");
  const request = (path, method = "GET", body, cookie) => fetch(new URL(path, origin), {
    method, redirect: "manual",
    headers: {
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
  const signIn = await post("/api/auth/login", { username, password }, undefined, 200);
  const owner = signIn.headers.get("set-cookie").split(";")[0];
  const create = async (path, data) => (await post(`/api/restaurant/${path}`, data, owner)).json();
  const area = await create("dining-areas", { name: `Fulfillment ${suffix}`, displayOrder: 0 });
  async function open(suffixPart) {
    const table = await create("tables", { number: `F${suffixPart}${suffix}`, displayName: "Dining", diningAreaId: area.id, seatCapacity: 4 });
    const issued = await create(`tables/${table.id}/sessions`, {});
    const qr = await (await request(`/api/restaurant/tables/${table.id}/qr`, "GET", undefined, owner)).json();
    const token = new URL(qr.url).pathname.split("/").at(-1);
    const joined = await post(`/api/guest/tables/${token}/join`, { pin: issued.pin });
    return joined.headers.get("set-cookie").split(";")[0];
  }
  const guest = await open("A");
  const unrelated = await open("B");
  assert.equal((await request("/api/live/guest/negotiate?negotiateVersion=1", "POST", {}, owner)).status, 401);

  const product = await create("products", {
    sku: `FILL-${suffix}`, name: `Sparkling ${suffix}`, unitPrice: 2, quantityOnHand: 3, reorderLevel: 0,
    catalog: { stationId: 2, productType: "DRINK", stockTrackingMode: "DIRECT", modifierGroupIds: [], displayOrder: 0, isFeatured: false },
  });
  const hub = (audience, cookie) => new HubConnectionBuilder()
    .withUrl(new URL(`/api/live/${audience}`, origin).toString(), {
      transport: HttpTransportType.LongPolling, headers: { Cookie: cookie, Origin: origin },
    }).configureLogging(LogLevel.None).build();
  const staffHub = hub("staff", owner);
  const guestHub = hub("guest", guest);
  const otherHub = hub("guest", unrelated);
  let otherNotifications = 0;
  otherHub.on("WorkspaceChanged", () => { otherNotifications++; });

  async function afterNotification(connection, action) {
    let callback;
    let timer;
    const observed = new Promise((resolve, reject) => {
      callback = resolve;
      timer = setTimeout(() => reject(new Error("SignalR notification timed out")), 7000);
      connection.on("WorkspaceChanged", callback);
    });
    try {
      const [result] = await Promise.all([action(), observed]);
      return result;
    } finally {
      clearTimeout(timer);
      connection.off("WorkspaceChanged", callback);
    }
  }

  try {
    await Promise.all([staffHub.start(), guestHub.start(), otherHub.start()]);
    const items = [{ productId: product.id, variantId: null, quantity: 1, modifierIds: [], instructions: "No ice" }];
    const quote = await (await post("/api/guest/orders/quote", { items }, guest, 200)).json();
    const order = await (await afterNotification(staffHub, () =>
      post("/api/guest/orders", { idempotencyKey: randomUUID(), quoteVersion: quote.version, items }, guest))).json();
    await afterNotification(guestHub, () => post(`/api/restaurant/orders/${order.id}/confirm`, {}, owner, 200));
    assert.match(await (await request("/bar", "GET", undefined, owner)).text(), new RegExp(`Sparkling ${suffix}`));
    assert.doesNotMatch(await (await request("/kitchen", "GET", undefined, owner)).text(), new RegExp(`Sparkling ${suffix}`));
    const line = order.items[0];
    await afterNotification(guestHub, () => post(`/api/restaurant/preparation/bar/stations/2/items/${line.id}/ready`, {}, owner, 204));
    assert.match(await (await request("/waiter", "GET", undefined, owner)).text(), /Mark served/);
    await post(`/api/restaurant/orders/${order.id}/items/${line.id}/serve`, {}, owner, 204);
    await afterNotification(staffHub, () => post("/api/guest/service-requests", { kind: "WATER" }, guest));
    const service = await (await request("/api/restaurant/service-requests", "GET", undefined, owner)).json();
    const water = service.find((entry) => entry.kind === "WATER");
    assert.ok(water);
    await post(`/api/restaurant/service-requests/${water.id}/acknowledge`, {}, owner, 204);
    await post(`/api/restaurant/service-requests/${water.id}/complete`, {}, owner, 204);
    assert.match(await (await request("/service", "GET", undefined, guest)).text(), /Completed/);
    assert.equal(otherNotifications, 0);
  } finally {
    await Promise.all([staffHub.stop(), guestHub.stop(), otherHub.stop()]);
  }
});
