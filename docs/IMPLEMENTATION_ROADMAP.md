# Implementation roadmap

- [x] Phase 1. Repository review, domain-oriented folders, employee auth, dynamic roles and capability catalog, settings, migrations, tests.
- [x] Phase 2. Categories, product extensions, modifiers, variants and preparation stations with employee assignments. Catalog pages and actions use dynamic role permissions.
- [x] Phase 3. Dining areas, tables, printable QR codes, temporary table sessions and PIN-based guest access. Staff actions use dynamic role permissions.
- [x] Phase 4. Bilingual guest menu, independent carts, server pricing, retry-safe submissions, private order history, shared bills and the permission-gated staff order queue.
- [x] Phase 5. Order and item fulfillment, scoped SignalR updates, Kitchen and Bar displays, waiter requests, and DIRECT stock deduction on confirmation.
- [x] Phase 6. Cashier POS, manual orders, invoice snapshots, split and partial payments, manual KHQR, refunds, thermal printing, and table checkout.
- [ ] Phase 7. Inventory operations, stock history, suppliers and purchases. Reuses the DIRECT stock deduction contract and existing balance.
- [ ] Phase 8. Expenses, shifts, dashboard metrics and Excel/PDF reports. Depends on finalized financial, order and stock records.
- [ ] Phase 9. Security, performance, operational integration tests, deployment, backup/restore and installation documentation. Release only after validating upgrade and restore paths.

Phase 7 is next. Add inventory operations, stock history, suppliers and purchases.

Phase 6 passed 29 backend tests and 17 frontend tests on disposable PostgreSQL, including the live cashier workflow, role-restricted KHQR activation, and the upgrade of a served Phase 5 order. The frontend production build and lint passed.

Phase 4 passed 21 backend tests and 14 frontend tests, including the live two-guest ordering workflow. The migration preserved a Phase 3 guest admission and assigned its independent cart key on disposable PostgreSQL.

Phase 3 passed 16 backend tests and 11 frontend tests, including the live QR, guest PIN and close workflow. The EF model snapshot, the Phase 2 upgrade on disposable PostgreSQL, and Docker Compose configuration were verified.

Phase 2 passed 12 backend tests against disposable PostgreSQL databases and 8 frontend tests, including the live catalog and staff role workflows. The migration retained prices and stock data for existing products and passed the EF model snapshot check.

Phase 1 was verified with 8 backend tests against disposable PostgreSQL databases and 5 frontend tests, including the live HTTP workflow across Next.js and ASP.NET Core. Fresh migrations, adoption of a legacy schema, and the EF model snapshot were checked. Docker Compose configuration was validated.
