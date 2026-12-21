# API and frontend endpoints

## Phase 1

| Method | API | Access |
| --- | --- | --- |
| POST | /api/auth/login | Employee credentials |
| GET | /api/auth/me | Live employee session |
| POST | /api/auth/logout | Employee session revocation |
| GET | /api/employees | staff.view. Supports search and pagination. |
| GET | /api/employees/permissions | OWNER. Assignable overrides, presets and roles. |
| POST | /api/employees | OWNER |
| PUT | /api/employees/{id} | Authorized staff profile editor or OWNER |
| PUT | /api/employees/{id}/access | OWNER |
| PUT | /api/employees/{id}/status | OWNER or authorized STAFF deactivator |
| GET | /api/roles | OWNER. List built-in and custom roles with selected grants. |
| GET | /api/roles/catalog | OWNER. Module, submodule, page and action tree. |
| POST | /api/roles | OWNER. Create a custom role. |
| PUT | /api/roles/{code} | OWNER. Rename a custom role and replace its grants. |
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
| POST | /api/tables/{id}/sessions | table.open. Returns the new session and its PIN. |
| POST | /api/table-sessions/{id}/pin | table.pin. Returns a replacement PIN. |
| POST | /api/table-sessions/{id}/bill | table.bill |
| POST | /api/table-sessions/{id}/close | table.close. Send `cancelled: true` to cancel a session. |
| GET | /api/table-sessions/{id}/targets | table.transfer or table.merge. Results are filtered by permission. |
| POST | /api/table-sessions/{id}/transfer | table.transfer. Send destination `tableId`. |
| POST | /api/table-sessions/{id}/merge | table.merge. Send destination `targetSessionId`. |
| GET | /api/guest/tables/{token} | Anonymous table lookup by current public QR identifier. |
| POST | /api/guest/tables/{token}/join | Anonymous PIN submission. Returns a temporary credential to the API caller. |
| GET, POST | /api/guest/session, /api/guest/logout | Active guest with `Authorization: Guest <credential>`. |

The table list supports `search`, `active`, `areaId`, `page` and `pageSize`, and returns the server time for countdowns. The staff pages are `/dining-areas` and `/tables`. Guests scan `/q/[token]` and view their admission at `/table-session`. The Next.js proxy sets the guest credential in a separate HTTP-only cookie and leaves it out of the browser JSON response. Closed, expired or revoked admissions return 401 on protected guest actions. Unknown or replaced QR identifiers return 404.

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

## Planned routes

| Phase | API families | Screen routes |
| --- | --- | --- |
| 6 | /api/invoices, /api/payments, /api/refunds | /pos, /payments, /invoices |
| 7 | /api/inventory, /api/suppliers, /api/purchases | /inventory, /inventory/movements, /suppliers, /purchases |
| 8 | /api/expenses, /api/shifts, /api/reports | /expenses, /shifts, /reports |
| 9 | /api/audit-logs and deployment verification | /audit-logs |
