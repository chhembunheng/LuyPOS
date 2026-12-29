import test from "node:test";
import assert from "node:assert/strict";
import { newCartId, newGuestCredential } from "../src/features/ordering/cart-id.ts";
import { cartPayload, parseCart } from "../src/features/ordering/cart-model.ts";
import { guestOrderingAllows, guestHref, guestRoutes, guestOrderPath, staffOrderingAllows, tableQuery } from "../src/features/ordering/routes.ts";
import { can, workspaces } from "../src/features/identity/access.ts";

test("cart checkout sends item references and selections without client prices", () => {
  const item = {
    key: "line", productId: 7, variantId: 3, quantity: 2, modifierIds: [7, 2], instructions: "No cutlery",
    name: "Latte", costPrice: 1, unitPrice: 10, imageUrl: "https://example.test/image.jpg",
  };
  assert.deepEqual(cartPayload([item]), [{ productId: 7, variantId: 3, quantity: 2, modifierIds: [2, 7], instructions: "No cutlery" }]);
  assert.deepEqual(parseCart("{"), { items: [], attempt: null });
  assert.deepEqual(parseCart(JSON.stringify({ items: [item], attempt: { idempotencyKey: "id" } })).attempt, { idempotencyKey: "id" });
  assert.match(newCartId(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.match(newGuestCredential(), /^[A-F0-9]{64}$/);
  assert.equal(guestOrderPath("token"), "tables/token/orders");
  assert.equal(guestHref(guestRoutes.cart, "km", tableQuery("token")), "/cart?tableQr=token&lang=km");
});

test("guest and staff proxies expose different allowed order actions", () => {
  assert.equal(guestOrderingAllows("menu/products/2", "GET"), true);
  assert.equal(guestOrderingAllows("menu/products/2", "POST"), false);
  assert.equal(guestOrderingAllows("menu/products/../orders", "GET"), false);
  assert.equal(guestOrderingAllows("orders/quote", "POST"), true);
  assert.equal(guestOrderingAllows("orders/2/reject", "POST"), false);
  assert.equal(staffOrderingAllows("orders/2/reject", "POST"), true);
  assert.equal(staffOrderingAllows("orders/quote", "POST"), false);
  assert.equal(guestHref(guestRoutes.menu, "km", new URLSearchParams({ search: "ice tea" })), "/menu?search=ice+tea&lang=km");
  const role = { id: 3, username: "orders", role: "CUSTOM_example", permissions: ["order.view"] };
  assert.deepEqual(workspaces.filter(({ permission }) => can(role, permission)).map(({ href }) => href), ["/orders"]);
});
