# Business rules

## Phase 1

- OWNER and STAFF are built-in. Owners can define additional roles and select grants grouped by module, submodule, page and action. The first owner is provisioned using installation configuration. A serialized last-active-owner check protects deactivation and demotion. Existing accounts require explicit enrollment or bootstrap adoption before accessing the restaurant workspace.
- Effective grants combine the assigned role's active grants and individual allows, then remove individual denies. Presets apply collections of staff grants. Cost visibility is separate from product read access. Product writes require permission and cannot use the existing write DTO to alter cost without cost access.
- Restaurant settings have one versioned record. English and Khmer naming and language choices, hours, branding, contact, receipts, payment methods, USD/KHR currency and exchange rate, taxes, service charge, ordering and table preferences are validated. Settings affect later flows when those modules are delivered.

## Phase 2 catalog

- An existing item keeps its associations when an older client updates its base fields. Assigning a new category, station, or modifier group requires an available definition. An existing association can be retained when its definition becomes unavailable.
- A modifier group is required when minimum selections is positive. An available group needs at least as many available options as its maximum selections. Each option carries a nonnegative decimal price addition.
- A variant SKU is unique within a product. Each variant carries its own selling price. DIRECT stock uses the existing product-level quantity and reorder level. Recipe tracking remains an extension of the stock mode.
- Kitchen, Bar and Dessert are seeded station types and initial stations. Custom stations and eligible employee assignments are managed separately from kitchen and bar queue permissions.

## Phase 3 dining and sessions

- An active table must belong to an active area. Staff open an available table and receive a six-digit PIN with a validity of up to 15 minutes. The guest session expiry comes from the restaurant's configured table session duration.
- The permanent QR code identifies the physical table. Replacing a QR code revokes its previous identifier. Guests who have already joined retain access until their admission expires, is revoked, or their session ends.
- Incorrect PIN attempts are limited per session across API instances. A session allows up to eight incorrect attempts per one-minute window and up to 100 current guest credentials. A network-level limit also applies to join requests.
- A transfer keeps the session and admitted guests, puts the source table into cleaning, and issues a fresh PIN for the destination. A merge moves eligible guests to another open session, preserves the source's merge history, and puts the source table into cleaning.
- Requesting the bill stops new joins and lets admitted guests view the table session. Expiry ends guest access. Staff explicitly close an expired session before reopening the table, so expiry can never silently settle a future unpaid bill. Closing or cancelling releases the table into cleaning.

## Phase 4 guest ordering

- Only a current table admission can browse the guest menu and see its own orders and table total. Each admission has its own browser cart. The table bill contains aggregate amounts and an order count. Personal items and notes remain in the individual guest's order history and the staff order workspace.
- The server validates catalog availability, variants, modifier groups, quantities and instructions. It rounds the charged unit price and each charge to cents for USD or whole riel for KHR, with midpoints away from zero. Tax and service charge are calculated independently on the subtotal.
- The first chargeable order fixes the session's pricing terms. Every order retains its own snapshot. Merges preserve these snapshots and allow a common currency.
- Submission uses a reviewed quote and a guest-scoped idempotency key. The server checks the session and stock while it saves the order. The same key and cart recover an earlier result after a retry.
- Pending DIRECT items reserve availability across tables. Order rejection and pending item cancellation release the corresponding reservation. With automatic confirmation enabled, orders containing only NONE items can confirm immediately when routable.
- Requesting the bill stops new submissions. Pending and confirmed orders contribute to the total. Staff can reject pending orders with a guest-visible reason. Unsettled orders prevent closing or cancelling the table. Payment and final settlement follow in Phase 6.

## Phase 5 fulfillment and service

- Explicit confirmation deducts DIRECT quantities from the product balance and records one sale movement per order and product in the same transaction. Retrying confirmation leaves the result and stock intact. Confirmation fails if stock is insufficient or a required station is unavailable.
- Orders route to their items' configured stations. Unassigned items route to an active Kitchen station. Each station prepares and marks its own items ready. Waiters serve ready items individually. The order status reflects progress across its remaining items.
- Cancelling a confirmed item before preparation restores its DIRECT stock. Cancelling an item after preparation starts preserves its deduction. Cancelled lines reduce the payable subtotal, tax and service charge from the original pricing terms. The original snapshot and the transition history are retained.
- A guest can request waiter service through a current table admission. Each table can have one open or acknowledged request per type. Recent retries return the existing request. An authorized waiter can acknowledge, complete or cancel it. The bill flow queues a bill request and pauses new submissions.

## Restaurant operations overview

| Aggregate | Allowed progression |
| --- | --- |
| Physical table | AVAILABLE → OCCUPIED → BILL_REQUESTED → CLEANING → AVAILABLE. OUT_OF_SERVICE applies outside active sessions. |
| Table session | OPEN → BILL_REQUESTED → CLOSED. OPEN or BILL_REQUESTED → CANCELLED for eligible empty/unpaid sessions. |
| Order | PENDING → CONFIRMED or REJECTED. CONFIRMED → PREPARING → READY → SERVED → COMPLETED, with eligible cancellation before completion. Status follows remaining active item progress. |
| Order item | PENDING → CONFIRMED → PREPARING → READY → SERVED. Rejection and cancellation require an eligible prior state and an actor/reason. |
| Service request | PENDING → ACKNOWLEDGED → COMPLETED, or eligible cancel. Deduplicate outstanding requests by session and type. |
| Payment | PENDING → SUCCESS, FAILED or CANCELLED. Refund records reverse successful amounts and derive invoice refund state. |

- Future checkout must enforce the outstanding-balance and order rules before ending a session.
- Recalculate prices, taxes and service charges server-side, validate modifier limits, and snapshot prices and costs. Reverse DIRECT stock only for eligible unprepared cancellations. Audit each stock movement.
- Checkout locks the invoice/session and records exchange rate and rounding. Round final USD to cents and KHR to whole riel, midpoint away from zero. Allocate rounding remainders deterministically across split payments. Prevent overpayment apart from returned cash change. Close only after payment and resolution of active orders. Staff manually confirm KHQR in the MVP.
- Report by the configured restaurant timezone, default Asia/Phnom_Penh. Missing cost coverage must be visible in profit reports. Treat stocked purchases as inventory acquisition and expense the cost through sales.
