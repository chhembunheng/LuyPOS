import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

const origin = process.env.LUYPOS_FRONTEND_TEST_ORIGIN;
const username = process.env.LUYPOS_FRONTEND_TEST_OWNER;
const password = process.env.LUYPOS_FRONTEND_TEST_PASSWORD;

test("a printed QR opens a public menu while the seating QR joins and expires at close", {
  skip: !origin || !username || !password ? "Start a disposable frontend and API first." : false,
}, async () => {
  const suffix = randomBytes(4).toString("hex");
  const request = (path, method = "GET", body, cookie, caller = origin) => fetch(new URL(path, origin), {
    method, redirect: "manual",
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(method !== "GET" ? { Origin: caller, "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  async function login(name, secret) {
    const response = await request("/api/auth/login", "POST", { username: name, password: secret });
    assert.equal(response.status, 200);
    return response.headers.get("set-cookie").split(";")[0];
  }

  const owner = await login(username, password);
  async function create(path, body, cookie = owner) {
    const result = await request(`/api/restaurant/${path}`, "POST", body, cookie);
    assert.equal(result.status, 201, `${path} returned ${result.status}`);
    return result.json();
  }

  const area = await create("dining-areas", { name: `Patio ${suffix}`, nameKh: "រានហាល", displayOrder: 0 });
  const table = await create("tables", { number: `P${suffix}`, displayName: `Patio table ${suffix}`, seatCapacity: 4, diningAreaId: area.id });
  const role = await create("roles", { name: `Dining reader ${suffix}`, permissions: ["table.view"] });
  const workerPassword = randomBytes(24).toString("hex");
  const worker = await create("employees", {
    username: `dining-${suffix}`, email: `dining-${suffix}@example.test`, password: workerPassword, role: role.code, permissions: [],
  });
  const staff = await login(worker.username, workerPassword);

  const dashboard = await request(`/tables?areaId=${area.id}`, "GET", undefined, staff);
  assert.equal(dashboard.status, 200);
  const markup = await dashboard.text();
  assert.match(markup, /Patio table/);
  assert.match(markup, /Tables on this page/);
  assert.match(markup, new RegExp(`tables-area-${area.id}`));
  assert.doesNotMatch(markup, />Open table</);
  assert.equal((await request("/dining-areas", "GET", undefined, staff)).status, 307);
  assert.equal((await request(`/api/restaurant/tables/${table.id}/sessions`, "POST", {}, staff)).status, 403);

  const qr = await (await request(`/api/restaurant/tables/${table.id}/qr`, "GET", undefined, owner)).json();
  const printed = await request(`/api/restaurant/tables/${table.id}/qr/png?download=true`, "GET", undefined, owner);
  assert.equal(printed.status, 200);
  assert.match(printed.headers.get("content-disposition"), /attachment/);
  assert.equal(printed.headers.get("content-type"), "image/png");
  const path = new URL(qr.url, origin).pathname;
  assert.match(path, /^\/q\/[A-Za-z0-9_-]{32}$/);
  const landing = await request(path);
  assert.equal(landing.status, 307);
  const publicMenu = await request(landing.headers.get("location"));
  assert.equal(publicMenu.status, 200);
  const publicMarkup = await publicMenu.text();
  assert.match(publicMarkup, /Ask your server for this seating/);
  assert.match(publicMarkup, /role="search"/);
  assert.match(publicMarkup, /type="hidden"[^>]*name="tableQr"/);
  assert.doesNotMatch(publicMarkup, /aria-label="Guest navigation"/);
  assert.doesNotMatch(publicMarkup, /href="\/cart/);
  assert.equal((await request("/api/guest/bill")).status, 401);

  const issued = await create(`tables/${table.id}/sessions`, {});
  const qrPath = `/api/restaurant/table-sessions/${issued.id}/ordering-qr`;
  assert.equal((await request(qrPath, "GET", undefined, staff)).status, 403);
  assert.equal((await request(`${qrPath}/png`, "GET", undefined, owner)).headers.get("content-type"), "image/png");
  const orderingQr = await (await request(qrPath, "GET", undefined, owner)).json();
  const orderingPath = new URL(orderingQr.url).pathname;
  assert.match(orderingPath, /^\/order\/[A-Za-z0-9_-]{32}$/);
  assert.match(await (await request(orderingPath)).text(), /Opening your table/);

  const token = path.split("/").at(-1);
  assert.equal((await request(`/api/guest/seatings/${token}/join`, "POST")).status, 404);
  const joinPath = `/api/guest/seatings/${orderingPath.split("/").at(-1)}/join`;
  assert.equal((await request(joinPath, "POST", undefined, undefined, "https://foreign.example")).status, 403);
  const joined = await request(joinPath, "POST");
  assert.equal(joined.status, 201);
  const cookieHeader = joined.headers.get("set-cookie");
  assert.match(cookieHeader, /^luypos\.guest=/);
  assert.match(cookieHeader, /HttpOnly/i);
  const guest = cookieHeader.split(";")[0];
  assert.equal(Object.hasOwn(await joined.json(), "credential"), false);
  assert.equal((await request("/api/restaurant/tables", "GET", undefined, guest)).status, 401);
  assert.equal((await request("/api/guest/session", "GET", undefined, owner)).status, 401);
  const guestPage = await request("/table-session", "GET", undefined, guest);
  assert.equal(guestPage.status, 200);
  assert.match(await guestPage.text(), /You joined this table/);

  const rotated = await request(`/api/restaurant/tables/${table.id}/qr/rotate`, "POST", {}, owner);
  assert.equal(rotated.status, 200);
  assert.equal((await request(`/api/guest/tables/${token}`)).status, 404);
  assert.equal((await request("/api/guest/session", "GET", undefined, guest)).status, 200);
  const close = await request(`/api/restaurant/table-sessions/${issued.id}/close`, "POST", { cancelled: false }, owner);
  assert.equal(close.status, 200);
  assert.equal((await request("/api/guest/session", "GET", undefined, guest)).status, 401);
  const ended = await request("/table-session", "GET", undefined, guest);
  assert.match(await ended.text(), /No active table session/);
  assert.equal((await request(joinPath, "POST")).status, 404);
  assert.equal((await request(`/api/restaurant/tables/${table.id}/ready`, "POST", {}, owner)).status, 200);
  const next = await create(`tables/${table.id}/sessions`, {});
  const nextQr = await (await request(`/api/restaurant/table-sessions/${next.id}/ordering-qr`, "GET", undefined, owner)).json();
  assert.notEqual(nextQr.url, orderingQr.url);
  assert.equal((await request(joinPath, "POST")).status, 404);
  assert.equal((await request("/api/guest/orders", "POST", {}, guest)).status, 401);
  assert.equal((await request(new URL((await rotated.json()).url).pathname)).status, 307);
});
