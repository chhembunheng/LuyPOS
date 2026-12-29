# Database design

The existing schema uses bigint keys, snake_case PostgreSQL columns, UTC timestamps, soft deletion where modeled, and partial unique indexes on active links. Phase 1 reuses users, roles, permissions, role/permission links, languages, audit log/detail, login history and user sessions. The `menus` table is system navigation. DIRECT stock uses `products.quantity_on_hand` as its current balance.

```mermaid
erDiagram
    USER ||--o{ USER_ROLE : has
    ROLE ||--o{ USER_ROLE : assigns
    USER ||--o{ USER_PERMISSION : has
    PERMISSION ||--o{ USER_PERMISSION : grants
    ROLE ||--o{ ROLE_PERMISSION : contains
    PERMISSION ||--o{ ROLE_PERMISSION : identifies
    MENU |o--o{ MENU : groups
    MENU ||--o{ MENU_PERMISSION : catalogs
    PERMISSION ||--o{ MENU_PERMISSION : maps
    USER ||--o{ USER_SESSION : authenticates
    USER ||--o{ AUDIT_LOG : acts
    RESTAURANT_SETTING |o--o{ AUDIT_LOG : changes
```

The unique nullable role code identifies protected OWNER, built-in STAFF and custom roles with immutable identifiers. Legacy roles retain their data and have no business role code until an owner enrolls the account. Existing menu rows can have one of four catalog kinds, MODULE, SUBMODULE, PAGE and PAGE_ACTION. Menu-to-permission links group capabilities for editing. Role-to-permission links store grants. Direct employee permissions have an allow/deny flag. A settings row uses fixed key 1 and PostgreSQL xmin as its optimistic concurrency version. Employee access, role and settings writes use the existing audit log without recording password or token values.

See [README](../README.md) for migration adoption and initialization. Existing data remains in place. A migration baseline must match the existing schema before stamping migration history on a database created by the older application.

## Catalog schema

```mermaid
erDiagram
    PRODUCT_CATEGORY |o--o{ PRODUCT : groups
    PREPARATION_STATION |o--o{ PRODUCT : prepares
    PRODUCT ||--o{ PRODUCT_VARIANT : offers
    PRODUCT ||--o{ PRODUCT_MODIFIER_GROUP : configures
    MODIFIER_GROUP ||--o{ PRODUCT_MODIFIER_GROUP : attaches
    MODIFIER_GROUP ||--o{ MODIFIER : contains
    PREPARATION_STATION ||--o{ STAFF_STATION : schedules
    USER ||--o{ STAFF_STATION : serves
```

`CatalogFoundation` adds the catalog tables and optional assignments. Products already in the database retain their identity, SKU, prices and stock balances. Their initial product type is OTHER and stock mode is NONE. The existing `name` and `description` remain the English fields. `name_kh` and `description_kh` carry Khmer text for the two supported languages.

The migration seeds Kitchen, Bar and Dessert stations. Variant SKUs are unique within a product and variants carry absolute selling prices. `product_modifier_groups` preserves assignment order. Modifier options carry decimal price additions and retain their IDs through edits. Catalog edits use a transaction lock around changes to definitions and references. Deletes soft-delete records, and products must be detached before a referenced category, station or modifier group can be deleted.

## Dining and table session schema

```mermaid
erDiagram
    DINING_AREA ||--o{ RESTAURANT_TABLE : includes
    RESTAURANT_TABLE ||--o{ TABLE_QR_CODE : identifies
    RESTAURANT_TABLE ||--o{ TABLE_SESSION : hosts
    TABLE_SESSION ||--o{ TABLE_SESSION_GUEST : admits
    USER ||--o{ TABLE_SESSION : opens
    TABLE_SESSION |o--o{ TABLE_SESSION : merges
```

`DiningFoundation` adds the five dining and session tables. Table numbers are unique among current tables. QR tokens are opaque random identifiers and a partial unique index enforces one current QR per table. Another partial unique index enforces one OPEN or BILL_REQUESTED session per table. Finishing a session releases that constraint and puts the table into cleaning.

Sessions record the opening and closing employees, UTC times, a unique ordering QR token that is cleared when the session ends. Guest rows store only a hash of an independently generated credential and its expiry. Transfers keep the session ID. A merge retains the source session with a link to the destination and moves eligible guest rows to the destination under the same transaction.

## Guest ordering schema

```mermaid
erDiagram
    TABLE_SESSION ||--o{ ORDER : groups
    TABLE_SESSION_GUEST ||--o{ ORDER : submits
    ORDER ||--|{ ORDER_ITEM : contains
    ORDER_ITEM ||--o{ ORDER_ITEM_MODIFIER : snapshots
    PRODUCT ||--o{ ORDER_ITEM : supplies
    PRODUCT_VARIANT |o--o{ ORDER_ITEM : selects
    MODIFIER ||--o{ ORDER_ITEM_MODIFIER : selects
```

`GuestOrderingFoundation` gives existing and new admissions independent UUID cart keys. It adds orders, order items and modifier snapshots. A unique index on guest ID and submission key provides duplicate protection across retries and table merges. Order rows freeze currency, exchange rate, tax, service charges and totals. Items snapshot localized names, variant names, base price, selected option prices, computed unit price, quantity and available unit cost.

The dining write lock serializes ordering with table-level moves, guest revocation and closure. Orders take a shared catalog lock during final pricing and availability checks. Active pending DIRECT items reserve product stock in the order ledger. Rejection releases those holds. A merge reassigns orders atomically and keeps the table number recorded at submission.

## Fulfillment and waiter service schema

`FulfillmentFoundation` adds preparation timestamps and cancellation details to the existing items, optional adjusted totals to orders, and `order_transitions` for employee or system actions. Preparation queues are projected from items by station. The migration backfills Phase 4 confirmed orders and assigns items missing a station to Kitchen when available.

`order_stock_movements` records each DIRECT order/product sale and each eligible line return. Unique indexes protect sale and return records against duplicate writes. Order mutations acquire the dining lock before the catalog stock lock. Balance updates and movements commit together.

`service_requests` ties a request to its table session and records the requesting guest and handling employees where applicable. A partial unique index allows one active request per session and type. Merges move requests to the destination and resolve active duplicates. Closing a session cancels its active requests.

For an operational rollback after fulfillment begins, restore the pre-upgrade database backup with the earlier application version. The earlier schema cannot represent fulfillment statuses or audit newly deducted stock.

## Billing and checkout schema

`BillingFoundation` adds invoices, invoice items, payments, payment allocations, refunds, and refund allocations. The unique session key enforces one invoice per table session. Immutable invoice lines reference served order items and preserve bilingual descriptions, charged prices, quantities, discounts, taxes, and fees. Receipt branding and the checkout exchange rate are stored on the invoice.

Payment allocations identify the exact lines paid. Refund allocations reverse the corresponding tender's allocations. Financial amounts use decimal columns and restrictive foreign keys preserve the settlement trail. Invoice-scoped payment keys, payment-scoped refund keys, and unique incoming electronic references are indexed. The dining transaction lock serializes invoice issuing, payment, refunds and checkout with order and table changes.

Manual orders record the employee ID and leave the guest ID empty. QR orders retain their original guest ID and private history. For a rollback after Phase 6 transactions exist, restore a compatible pre-upgrade backup with the earlier application version.

## Inventory and purchasing schema

`InventoryFoundation` extends the existing `order_stock_movements` ledger in place. Existing sales and returns retain their IDs and quantities. The migration records an opening balance for tracked products and compares the latest legacy movement with the current product balance. Any legacy gap is recorded as a migration adjustment. The catalog balance is preserved.

Ledger entries identify their product, snapshot its SKU and name, store the signed change and resulting balance, and reference their order, purchase line or staff adjustment where applicable. A unique purchase-line index prevents duplicate receiving entries. Employee-scoped request keys enforce adjustment and purchase creation retries. Stock writers and order confirmation share the same PostgreSQL transaction lock.

`suppliers`, `purchases` and `purchase_items` retain supplier and product snapshots, draft revisions, receiving and cancellation timestamps, employee IDs, and decimal costs. An archive retains the supplier and its prior deliveries. Restore a supported pre-inventory backup for a rollback after inventory operations begin.

## Finance and reporting schema

```mermaid
erDiagram
    CASHIER_SHIFTS ||--o{ CASH_MOVEMENTS : reconciles
    CASHIER_SHIFTS o|--o{ EXPENSES : funds
```

`FinanceOperations` adds `expenses`, `cashier_shifts` and `cash_movements`. Expenses retain their category, staff actor, amount, business date and void history. The cash ledger references the original payment, refund or expense when applicable. A filtered unique index enforces one open shift per cashier. Request keys, source uniqueness and the dining transaction lock keep repeated cash and billing operations consistent.

Reports query existing invoice, payment, refund, order and inventory data with supporting date indexes. The migration preserves existing transactions and leaves earlier payments outside the shift ledger. Once expenses or shifts exist, rollback requires a compatible database backup.
## Branch isolation

The `branches` and `employee_branches` tables identify business locations and employee memberships. Existing operational records are assigned to branch 1. Catalog, dining, ordering, fulfillment, billing, inventory, expenses, cashier shifts and service requests have an indexed branch foreign key. Operational queries and writes use the branch selected by an authenticated employee or resolved from a guest's table QR or credential. Role definitions, navigation, and restaurant preferences are shared by the business. Branch-level table numbers, product SKUs and station codes can be reused across locations. A takeaway session has no physical table foreign key.
