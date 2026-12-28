import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

const origin = process.env.LUYPOS_FRONTEND_TEST_ORIGIN;
const username = process.env.LUYPOS_FRONTEND_TEST_OWNER;
const password = process.env.LUYPOS_FRONTEND_TEST_PASSWORD;

test("owner configures catalog data, and a variant-only role sees the scoped workspace", {
  skip: !origin || !username || !password ? "Start a disposable frontend and API first." : false,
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

  async function login(name, secret) {
    const response = await request("/api/auth/login", "POST", { username: name, password: secret });
    assert.equal(response.status, 200);
    return response.headers.get("set-cookie").split(";")[0];
  }

  const owner = await login(username, password);
  async function create(path, payload, cookie = owner) {
    const response = await request(`/api/restaurant/${path}`, "POST", payload, cookie);
    assert.equal(response.status, 201, `${path} returned ${response.status}`);
    return response.json();
  }

  const category = await create("categories", { name: `Drinks ${suffix}`, nameKh: "ភេសជ្ជៈ", displayOrder: 0 });
  const station = await create("stations", { name: `Coffee bar ${suffix}`, code: `COFFEE-${suffix}`, kind: "CUSTOM", displayOrder: 4 });
  const group = await create("modifiers", {
    name: `Ice ${suffix}`, minSelections: 0, maxSelections: 1, displayOrder: 1,
    options: [{ name: "Less ice", nameKh: "ទឹកកកតិច", additionalPrice: 0.25, displayOrder: 0 }],
  });
  const product = await create("products", {
    sku: `DRINK-${suffix}`, name: `Iced coffee ${suffix}`, unitPrice: 3.5, costPrice: 1, quantityOnHand: 10, reorderLevel: 2,
    catalog: {
      nameKh: "កាហ្វេទឹកកក", categoryId: category.id, stationId: station.id, productType: "DRINK",
      stockTrackingMode: "DIRECT", modifierGroupIds: [group.id], isFeatured: true, preparationMinutes: 5, displayOrder: 0,
    },
  });
  await create(`variants/${product.id}`, { name: "Large", sku: "LARGE", unitPrice: 4.5, displayOrder: 1 });

  const screens = [
    [`/categories?search=${suffix}`, "ភេសជ្ជៈ"],
    [`/stations?search=${suffix}`, "Coffee bar"],
    [`/modifiers?search=${suffix}`, "Optional"],
    [`/products?search=${suffix}`, "កាហ្វេទឹកកក"],
    [`/variants?search=${suffix}`, "Manage variants"],
    [`/variants?productId=${product.id}`, "Large"],
  ];
  for (const [path, expected] of screens) {
    const response = await request(path, "GET", undefined, owner);
    assert.equal(response.status, 200);
    assert.ok((await response.text()).includes(expected), `${path} should render ${expected}`);
  }

  const role = await create("roles", { name: `Variants ${suffix}`, permissions: ["variant.view"] });
  const staffPassword = randomBytes(24).toString("hex");
  const staff = await create("employees", {
    username: `variant-${suffix}`, email: `variant-${suffix}@example.test`,
    password: staffPassword, role: role.code, permissions: [],
  });
  const cookie = await login(staff.username, staffPassword);
  const chooser = await request(`/variants?search=${suffix}`, "GET", undefined, cookie);
  assert.equal(chooser.status, 200);
  assert.match(await chooser.text(), new RegExp(`/variants\\?productId=${product.id}`));
  assert.equal((await request(`/variants?productId=${product.id}`, "GET", undefined, cookie)).status, 200);
  assert.equal((await request("/products", "GET", undefined, cookie)).status, 307);
  const variant = { name: "Small", sku: "SMALL", unitPrice: 2.5, displayOrder: 0 };
  assert.equal((await request(`/api/restaurant/variants/${product.id}`, "POST", variant, cookie)).status, 403);
  const roleUpdate = await request(`/api/restaurant/roles/${role.code}`, "PUT",
    { name: role.name, permissions: ["variant.view", "variant.create"] }, owner);
  assert.equal(roleUpdate.status, 200);
  const added = await create(`variants/${product.id}`, variant, cookie);
  assert.equal(added.sku, "SMALL");
  assert.equal((await request(`/api/restaurant/variants/${product.id}/${added.id}`, "DELETE", undefined, cookie)).status, 403);
  assert.equal((await request(`/api/restaurant/variants/${product.id}/${added.id}`, "DELETE", undefined, owner)).status, 204);
});
