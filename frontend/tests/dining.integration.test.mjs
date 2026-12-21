import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

const origin = process.env.LUYPOS_FRONTEND_TEST_ORIGIN;
const username = process.env.LUYPOS_FRONTEND_TEST_OWNER;
const password = process.env.LUYPOS_FRONTEND_TEST_PASSWORD;

test("staff prints a QR, the guest joins with an HttpOnly session, and closing revokes guest access", {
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
  assert.doesNotMatch(markup, />Open table</);
  assert.equal((await request("/dining-areas", "GET", undefined, staff)).status, 307);
  assert.equal((await request(`/api/restaurant/tables/${table.id}/sessions`, "POST", {}, staff)).status, 403);

  const issued = await create(`tables/${table.id}/sessions`, {});
  const qr = await (await request(`/api/restaurant/tables/${table.id}/qr`, "GET", undefined, owner)).json();
  const printed = await request(`/api/restaurant/tables/${table.id}/qr/png?download=true`, "GET", undefined, owner);
  assert.equal(printed.status, 200);
  assert.match(printed.headers.get("content-disposition"), /attachment/);
  assert.equal(printed.headers.get("content-type"), "image/png");
  const path = new URL(qr.url, origin).pathname;
  assert.match(path, /^\/q\/[A-Za-z0-9_-]{32}$/);
  const landing = await request(path);
  assert.equal(landing.status, 200);
  assert.match(await landing.text(), /Join table/);

  const token = path.split("/").at(-1);
  const joinPath = `/api/guest/tables/${token}/join`;
  assert.equal((await request(joinPath, "POST", { pin: issued.pin }, undefined, "https://foreign.example")).status, 403);
  const joined = await request(joinPath, "POST", { pin: issued.pin });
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
  const close = await request(`/api/restaurant/table-sessions/${issued.session.id}/close`, "POST", { cancelled: false }, owner);
  assert.equal(close.status, 200);
  assert.equal((await request("/api/guest/session", "GET", undefined, guest)).status, 401);
  const ended = await request("/table-session", "GET", undefined, guest);
  assert.match(await ended.text(), /No active table session/);
});
