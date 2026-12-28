import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

const origin = process.env.LUYPOS_FRONTEND_TEST_ORIGIN;
const ownerName = process.env.LUYPOS_FRONTEND_TEST_OWNER;
const ownerPassword = process.env.LUYPOS_FRONTEND_TEST_PASSWORD;

test("owner configures a role and settings, and staff navigation follows the role", {
  skip: !origin || !ownerName || !ownerPassword ? "Start a disposable frontend and API first." : false,
}, async () => {
  const api = (path, { method = "GET", cookie, body, caller = origin } = {}) => fetch(new URL(path, origin), {
    method,
    redirect: "manual",
    headers: {
      ...(cookie && { Cookie: cookie }),
      ...(method !== "GET" && { Origin: caller, "Content-Type": "application/json" }),
    },
    ...(body && { body: JSON.stringify(body) }),
  });

  async function login(username, password) {
    const response = await api("/api/auth/login", { method: "POST", body: { username, password } });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { success: true });
    const header = response.headers.get("set-cookie");
    assert.match(header, /HttpOnly/i);
    assert.match(header, /SameSite=Lax/i);
    return header.split(";")[0];
  }

  assert.equal((await api("/roles")).status, 307);
  const registration = await api("/register");
  assert.equal(registration.status, 307);
  assert.equal(new URL(registration.headers.get("location"), origin).pathname, "/login");
  assert.equal((await api("/api/auth/register", { method: "POST", body: {} })).status, 404);
  assert.equal((await api("/api/auth/login", {
    method: "POST", caller: "https://foreign.example", body: { username: ownerName, password: ownerPassword },
  })).status, 403);

  const owner = await login(ownerName, ownerPassword);
  const rolePage = await api("/roles", { cookie: owner });
  assert.equal(rolePage.status, 200);
  assert.match(await rolePage.text(), /Add role/);
  const dashboard = await api("/dashboard", { cookie: owner });
  assert.equal(dashboard.status, 200);
  const dashboardMarkup = await dashboard.text();
  assert.doesNotMatch(dashboardMarkup, /dashboard-featured-title|dashboard-shortcuts|dashboard-modules/);
  const suffix = randomBytes(6).toString("hex");
  const createRole = await api("/api/restaurant/roles", {
    method: "POST", cookie: owner, body: { name: `Floor staff ${suffix}`, permissions: ["staff.view"] },
  });
  assert.equal(createRole.status, 201);
  const role = await createRole.json();

  const username = `floor-${suffix}`;
  const password = randomBytes(24).toString("hex");
  const createEmployee = await api("/api/restaurant/employees", {
    method: "POST", cookie: owner,
    body: { username, password, email: `${username}@example.test`, role: role.code, permissions: [] },
  });
  assert.equal(createEmployee.status, 201);
  const employee = await createEmployee.json();
  assert.equal(employee.role, role.code);
  assert.deepEqual(employee.permissions, []);
  assert.deepEqual(employee.excludedPermissions, []);

  const staff = await login(username, password);
  assert.equal((await api("/roles", { cookie: staff })).status, 307);
  const list = await api("/employees", { cookie: staff });
  assert.equal(list.status, 200);
  assert.match(await list.text(), new RegExp(username));
  assert.equal((await api("/api/restaurant/settings", { cookie: staff })).status, 403);

  const settings = await (await api("/api/restaurant/settings", { cookie: owner })).json();
  const save = await api("/api/restaurant/settings", {
    method: "PUT", cookie: owner, body: { ...settings, nameKh: "ហាងកាហ្វេ" },
  });
  assert.equal(save.status, 200);
  assert.equal((await save.json()).nameKh, "ហាងកាហ្វេ");

  const updateRole = await api(`/api/restaurant/roles/${role.code}`, {
    method: "PUT", cookie: owner, body: { name: role.name, permissions: ["staff.view", "setting.manage"] },
  });
  assert.equal(updateRole.status, 200);
  const settingsPage = await api("/settings", { cookie: staff });
  assert.equal(settingsPage.status, 200);
  assert.match(await settingsPage.text(), /ហាងកាហ្វេ/);
  assert.equal((await api("/api/auth/logout", { method: "POST", cookie: staff })).status, 204);
  assert.equal((await api("/api/restaurant/settings", { cookie: staff })).status, 401);

  const rolePath = `/api/restaurant/roles/${role.code}`;
  assert.equal((await api(rolePath, { method: "DELETE", cookie: owner })).status, 409);
  const roleList = await (await api("/api/restaurant/roles", { cookie: owner })).json();
  assert.equal(roleList.find(item => item.code === role.code).employeeCount, 1);
  assert.equal((await api(`/api/restaurant/employees/${employee.id}/access`, {
    method: "PUT", cookie: owner, body: { role: "STAFF", permissions: [], excludedPermissions: [] },
  })).status, 200);
  assert.equal((await api(rolePath, { method: "DELETE", cookie: owner, caller: "https://foreign.example" })).status, 403);
  assert.equal((await api(rolePath, { method: "DELETE", cookie: owner })).status, 204);
  assert.equal((await api(rolePath, { method: "DELETE", cookie: owner })).status, 404);
  assert.equal((await api("/api/restaurant/roles/OWNER", { method: "DELETE", cookie: owner })).status, 403);
});
