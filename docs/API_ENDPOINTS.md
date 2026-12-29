# API and frontend endpoints

## Phase 1

| Method | API | Access |
| --- | --- | --- |
| POST | /api/auth/login | Employee credentials |
| GET | /api/auth/me | Live employee session |
| POST | /api/auth/logout | Employee session revocation |
| GET | /api/branches/options | Active branches accessible to the signed-in employee. |
| GET | /api/branches | OWNER with `branch.view`. List business branches. |
| POST | /api/branches | OWNER with `branch.create`. Create a branch and its default preparation stations. |
| PUT | /api/branches/{id} | OWNER with `branch.update`. Edit branch details and availability. |
| GET, PUT | /api/branches/{id}/employees | OWNER with `branch.assign`. Read or replace branch memberships. |
| GET | /api/employees | staff.view. Supports search and pagination. |
| GET | /api/employees/permissions | OWNER. Assignable overrides, presets and roles. |
| POST | /api/employees | OWNER |
| PUT | /api/employees/{id} | Authorized staff profile editor or OWNER |
| PUT | /api/employees/{id}/access | OWNER |
| PUT | /api/employees/{id}/status | OWNER or authorized STAFF deactivator |
| GET | /api/roles | OWNER. List built-in and custom roles with selected grants and the protected-role flag. |
| GET | /api/roles/catalog | OWNER. Ordered menu, submenu, page and action tree. |
| PUT | /api/roles/catalog/order | OWNER. Saves sibling ordering from the complete ordered menu ID list. |
| GET | /api/workspace/menu | Authenticated employee. Ordered hierarchy and icon keys for workspace navigation. |
| PUT | /api/workspace/menu | OWNER with `menu.view` and `menu.update`. Saves the full ordered ID list and selected icon changes atomically. |
| GET | /api/workspace/menu/options | OWNER with `menu.view`. Lists existing workspace destinations and registered permissions. |
| POST | /api/workspace/menu/nodes | OWNER with `menu.view` and `menu.update`. Creates a menu, submenu, page or action beneath a valid parent. |
| PUT | /api/workspace/menu/nodes/{id} | OWNER with `menu.view` and `menu.update`. Renames, moves or updates the linked page or action permission. |
| DELETE | /api/workspace/menu/nodes/{id} | OWNER with `menu.view` and `menu.update`. Removes a navigation item and its descendants from the catalog. |
| POST | /api/roles | OWNER. Create a custom role. |
| PUT | /api/roles/{code} | OWNER. Rename an editable role and replace its grants. Owner and Administrator roles are protected. |
| DELETE | /api/roles/{code} | OWNER. Delete an unprotected role only when it has no employee assignments (including disabled employees). Returns 409 if assigned. |
| GET, PUT | /api/settings | setting.manage |
| GET, POST | /api/products | product.view or product.create respectively |
| GET, PUT, DELETE | /api/products/{id} | product.view, product.update, product.delete respectively |

Frontend routes are `/login`, `/dashboard`, `/employees`, `/roles`, and `/settings`. The dashboard uses the available workspaces and live identity. Staff browser requests are same-origin. Direct backend access uses a valid bearer access token and returns 401 for invalid sessions, 403 for insufficient permissions, 400 for invalid input and 409 for write conflicts.

## Phase 2 catalog

| Method | API | Access |
| --- | --- | --- |
| GET, POST | /api/categories | category.view or category.create respectively |
| GET, PUT, DELETE | /api/categories/{id} | category.view, category.update or category.delete respectively |
| GET | /api/products/page | product.view. Supports category, station, availability, search and page filters. |
| GET | /api/products/options | product.view, product.create or product.update. Returns active assignment IDs and names. |
| GET, POST | /api/modifiers | modifier.view or modifier.create respectively. Groups include options. |
| GET, PUT, DELETE | /api/modifiers/{id} | modifier.view, modifier.update or modifier.delete respectively |
| GET | /api/variants/products, /api/variants/products/{productId} | variant.view. Returns product ID, SKU and localized names. |
| GET, POST | /api/variants/{productId} | variant.view or variant.create respectively |
| GET, PUT, DELETE | /api/variants/{productId}/{id} | variant.view, variant.update or variant.delete respectively |
| GET, POST | /api/stations | station.view or station.create respectively |
| GET, PUT, DELETE | /api/stations/{id} | station.view, station.update or station.delete respectively |
| GET, PUT | /api/stations/{id}/employees | station.assign |

Catalog lists support `search`, `active`, `page` and `pageSize`. The existing unpaged Product collection remains available. Product create and update accept an optional `catalog` object. An update that omits it preserves catalog assignments and metadata. Modifier group updates include the complete set of options, with existing IDs supplied for options to retain. Admin routes are `/categories`, `/products`, `/modifiers`, `/variants`, and `/stations`.

## Phase 3 dining and guest access

| Method | API | Access |
| --- | --- | --- |
| GET, POST | /api/dining-areas | area.view or area.create respectively |
| PUT, DELETE | /api/dining-areas/{id} | area.update or area.delete respectively |
| GET | /api/tables, /api/tables/{id} | table.view |
| GET | /api/tables/areas | table.view or table.manage |
| POST, PUT, DELETE | /api/tables, /api/tables/{id} | table.manage |
| PUT | /api/tables/{id}/state | table.manage. Set available, cleaning or out of service. |
| POST | /api/tables/{id}/ready | table.clean. Mark a cleaned table available. |
| GET | /api/tables/{id}/qr, /api/tables/{id}/qr/png | table.qr.view. The PNG route accepts `download=true`. |
| POST | /api/tables/{id}/qr/rotate | table.qr.rotate |
| POST | /api/tables/{id}/sessions | table.open. Returns the new session. |
| GET | /api/table-sessions/{id}/ordering-qr, /api/table-sessions/{id}/ordering-qr/png | table.open, table.transfer or table.pin. Returns the current seating link or PNG. |
| POST | /api/table-sessions/{id}/bill | table.bill |
| POST | /api/table-sessions/{id}/close | table.close. Send `cancelled: true` to cancel a session. |
| GET | /api/table-sessions/{id}/targets | table.transfer or table.merge. Results are filtered by permission. |
| POST | /api/table-sessions/{id}/transfer | table.transfer. Send destination `tableId`. |
| POST | /api/table-sessions/{id}/merge | table.merge. Send destination `targetSessionId`. |
| GET | /api/guest/tables/{token} | Anonymous table lookup by current public QR identifier. |
| GET | /api/guest/tables/{token}/menu | Anonymous menu scoped to the table's branch. Supports `search`, `categoryId` and `page`. |
| GET | /api/guest/tables/{token}/ordering | Public ordering context, including whether the table accepts orders. |
| GET | /api/guest/tables/{token}/menu/products/{id} | Public product configuration. |
| POST | /api/guest/tables/{token}/orders/quote | Public cart quote. No table session is opened. |
| POST | /api/guest/tables/{token}/orders | Atomically opens or joins a table session and submits the reviewed order. A retry uses the same guest credential and idempotency key. |
| POST | /api/guest/seatings/{token}/join | Exchanges the current seating QR token for a temporary guest credential. |
| GET, POST | /api/guest/session, /api/guest/logout | Active guest with `Authorization: Guest <credential>`. |

The table list supports `search`, `active`, `areaId`, `page` and `pageSize`, and returns the server time for countdowns. The staff pages are `/dining-areas` and `/tables`. Guests scan `/q/[token]` to browse the menu or `/order/[token]` to join their seating. Admitted guests can view their session at `/table-session`. The Next.js proxy sets the guest credential in a separate HTTP-only cookie and leaves it out of the browser JSON response. Closed, expired or revoked admissions return 401 on protected guest actions. Unknown or replaced QR identifiers return 404.

## Phase 4 guest ordering

| Method | API | Access |
| --- | --- | --- |
| GET | /api/guest/ordering | Active guest. Returns restaurant display preferences, the table number and a cart storage key. |
| GET | /api/guest/menu | Active guest. Supports `search`, `categoryId` and `page`. |
| GET | /api/guest/menu/products/{id} | Active guest. Returns available variants and modifier groups. |
| POST | /api/guest/orders/quote | Active guest at an open table. Returns server-calculated prices, charges and a quote version. |
| POST | /api/guest/orders | Active guest. Returns 201 on creation and 200 when replaying the same submission. |
| GET | /api/guest/orders | Active guest. Lists the guest's own orders with `page` support. |
| GET | /api/guest/bill | Active guest. Shared totals and order count for the current table session. |
| POST | /api/guest/bill/request | Active guest. Requests the bill and stops new submissions. |
| POST | /api/guest/bill/cancel | Active guest. Cancels the pending bill request and reopens ordering before an invoice is issued. |
| GET | /api/orders, /api/orders/{id} | order.view. Staff can filter by `page`, `sessionId`, `status` and `table`. |
| POST | /api/orders/{id}/reject | order.reject. Pending orders only, with a required `reason`. |

A quote receives `items` containing product ID, optional variant ID, quantity, modifier option IDs and optional instructions. Submission uses the same items plus `quoteVersion` and a nonempty UUID `idempotencyKey`. Extra pricing fields are rejected. A stale quote, mismatched key or unavailable stock returns a conflict. After eight new successful submissions in a minute, a guest receives 429 for further new submissions during that window. Exact retries can still recover prior orders.

Guest pages are `/menu`, `/menu/[id]`, `/cart`, `/my-orders` and `/table-bill`. Staff use `/orders` or open a session's order list from **Tables**.

## Phase 5 fulfillment and service

| Method | API | Access |
| --- | --- | --- |
| GET | `/api/orders/{id}/history` | `order.view`. Includes order and item transitions. |
| POST | `/api/orders/{id}/confirm` | `order.confirm`. Confirms a pending order and consumes DIRECT stock. |
| POST | `/api/orders/{id}/cancel`, `/api/orders/{id}/items/{itemId}/cancel` | `order.cancel`. Requires a reason. |
| GET | `/api/orders/ready` | `order.serve`. Lists ready items with their table and ticket. |
| POST | `/api/orders/{id}/items/{itemId}/serve` | `order.serve`. Marks a ready item served. |
| GET | `/api/preparation/{queue}` | `kitchen.view` or `bar.view`, filtered to assigned stations for staff. `queue` is `kitchen` or `bar`. |
| POST | `/api/preparation/{queue}/stations/{stationId}/items/{itemId}/prepare` | `kitchen.prepare` or `bar.prepare`, with station access. |
| POST | `/api/preparation/{queue}/stations/{stationId}/items/{itemId}/ready`, `/api/preparation/{queue}/stations/{stationId}/orders/{id}/ready` | `kitchen.ready` or `bar.ready`, with station access. |
| GET, POST | `/api/guest/service-requests` | Active guest. Lists their requests or creates one from a request type and optional note. |
| GET | `/api/service-requests` | `service.view`. Lists open and acknowledged requests. |
| POST | `/api/service-requests/{id}/acknowledge`, `/api/service-requests/{id}/complete`, `/api/service-requests/{id}/cancel` | `service.acknowledge`, `service.complete` or `service.cancel` respectively. |

Staff use `/orders`, `/kitchen`, `/bar` and `/waiter`. Guests use `/service`, and their existing bill request also reaches the waiter queue. SignalR endpoints `/hubs/staff` and `/hubs/guest` publish `WorkspaceChanged` after commit. Browser connections use the same-origin `/api/live` proxy. The notification tells each authorized client to reload its data using the existing API endpoints.

## Phase 6 cashier and billing

| Method | API | Access |
| --- | --- | --- |
| GET | `/api/pos/sessions/{sessionId}/menu`, `/api/pos/products/{id}` | `order.create` or `order.update`. Uses the current server catalog. |
| GET, POST | `/api/pos/takeaways` | List active takeaway sessions or create a new one with `order.create`. No physical table is occupied. |
| GET | `/api/pos/orders/{id}/draft?sessionId={sessionId}` | `order.update`. Loads the pending manual order at the selected table. |
| POST | `/api/pos/sessions/{sessionId}/quote`, `/api/pos/sessions/{sessionId}/orders` | `order.create` for new orders or `order.update` when replacing a pending manual order. |
| GET | `/api/invoices`, `/api/invoices/{id}`, `/api/invoices/sessions/{sessionId}` | `payment.view`. Invoice list takes `page`. Session lookup returns 204 until an invoice is issued. |
| POST | `/api/invoices/sessions/{sessionId}` | `payment.view` and `payment.create`. Supply a fixed `discount` or `discountPercent` from 0 to 100. A nonzero discount requires `discount.apply` and a reason. Percentages use the server-calculated subtotal. |
| POST | `/api/invoices/{id}/payments` | `payment.view` and `payment.create`. Manual KHQR also requires `payment.khqr`. |
| GET, POST | `/api/invoices/{id}/payments/{paymentId}/refund-quote?amount=…`, `/api/invoices/{id}/payments/{paymentId}/refunds` | `payment.view` and `payment.refund`. Review the refund in the original tender currency and supply `expectedTenderAmount` when recording it. |
| POST | `/api/invoices/{id}/checkout` | `payment.view` and `table.close`. Requires a settled balance and resolved items. |

Order submissions take the server quote version, cart item references and a UUID idempotency key. The customer and POS carts calculate quotes automatically. Payments and refunds use a UUID `requestKey`. Retry the same request with the same key. The MVP cashier interface uses `TABLE` for full and partial payment. Existing API clients can also use `ORDER`, `ITEMS` and `equalParts`. Supply `amount` in invoice currency for a partial payment or the amount verified with the merchant. Cash `received` uses the tender currency. KHQR and bank transfers require the verified merchant reference.

Screens are `/pos`, `/invoices` and `/invoices/{id}`. Print views are `/invoices/{id}/receipt` with optional `payment`, and `/preparation-ticket/{id}` with queue and station filters.

## Phase 7 inventory and purchasing

| Method | API | Access |
| --- | --- | --- |
| GET | `/api/inventory` | `inventory.view`. Filter by search, low stock or inactive products. Valuation and unit cost require `product.cost.view`. |
| GET | `/api/inventory/movements` | `inventory.view`. Filter by product, movement type or SKU/name. |
| POST | `/api/inventory/adjustments` | `inventory.view` and `inventory.manage`. Send a UUID `requestKey`, product ID, movement kind, signed quantity change and reason. |
| GET, POST | `/api/suppliers` | `supplier.view`. Adding a supplier also requires `supplier.create`. |
| GET, PUT, DELETE | `/api/suppliers/{id}` | `supplier.view`. Editing also requires `supplier.update`. Archiving also requires `supplier.archive`. |
| GET, POST | `/api/purchases` | `purchase.view`. Creating a draft also requires `purchase.create`. |
| GET | `/api/purchases/products`, `/api/purchases/suppliers` | `purchase.view`. Search active purchasing options. |
| GET, PUT | `/api/purchases/{id}` | `purchase.view`. Editing a draft also requires `purchase.update` and its current revision. |
| POST | `/api/purchases/{id}/receive`, `/api/purchases/{id}/cancel` | `purchase.view` and the corresponding `purchase.receive` or `purchase.cancel` action. Pass the current revision. Cancellation also takes a reason. |
| POST | `/api/roles/catalog/enable` | OWNER. Enables selected purchasing, cashier shift or report export capabilities. |

Inventory, movements, suppliers and purchases support `page` and `pageSize`. Purchases accept a supplier, purchase date, external reference and lines with a DIRECT product, quantity and unit cost. Receiving commits the complete purchase and the associated stock changes together. The stock screens are `/inventory` and `/inventory/movements`. Purchasing screens are `/suppliers`, `/purchases`, `/purchases/new` and `/purchases/{id}`.

## Phase 8 finance and reporting

| Method | API | Access |
| --- | --- | --- |
| GET | `/api/dashboard` | `dashboard.view`. Financial and stock metrics depend on the matching report, expense and inventory permissions. |
| GET, POST | `/api/expenses` | `expense.view`. Recording an expense also requires `expense.manage`. |
| POST | `/api/expenses/{id}/void` | `expense.view` and `expense.manage`. Takes a reason. |
| GET | `/api/shifts`, `/api/shifts/{id}`, `/api/shifts/current` | `shift.view`. The list and detail include other employees only with `shift.all`. |
| POST | `/api/shifts` | `shift.view` and `shift.open`. Takes an opening cash count in USD and KHR and a UUID request key. |
| POST | `/api/shifts/{id}/cash` | `shift.view` and `shift.cash`. Records cash in or out with a reason and a UUID request key. |
| POST | `/api/shifts/{id}/close` | `shift.view` and `shift.close`. Takes the actual USD and KHR cash counts and an optional note. |
| GET | `/api/reports`, `/api/reports/excel` | `report.view` plus the selected report's grants. Excel also requires `report.export`. |

Expenses and shifts support `from`, `to` and `page`. Expenses accept `includeVoided=true` to include voids. Reports accept inclusive ISO dates `from` and `to` in the restaurant timezone, with a maximum range of 366 days. The `kind` values are `sales`, `products`, `categories`, `employees`, `payments`, `inventory`, `movements`, `expenses`, `profit`, `cancelled`, `refunds`, `shifts`, `payment-methods`, `order-value`, `expense-categories`, `expense-days` and `low-stock`. Sales accept `group=day|week|month`.

The finance screens are `/expenses`, `/shifts` and `/reports`. Authorized staff can also open `/reports/print` for printing or saving to PDF.

## Planned routes

| Phase | API families | Screen routes |
| --- | --- | --- |
| 9 | /api/audit-logs and deployment verification | /audit-logs |
