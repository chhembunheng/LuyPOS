# LuyPOS project overview

LuyPOS runs one restaurant at one physical location per installation and PostgreSQL database. Dining areas, tables, kitchen stations, employees, and ordering devices share that installation. Customers will order anonymously from a table session. Employee access uses a protected OWNER role, a built-in STAFF role and owner-defined custom roles.

## Repository review

| Area | Starting point | Phase 1 |
| --- | --- | --- |
| Backend | ASP.NET Core 10 controllers, scoped services and repositories, EF Core/Npgsql, Scalar/OpenAPI | Live employee authorization, employee administration, settings |
| Identity | Users, translated roles, direct and role permissions, JWT login, login history and refresh-token storage. Registration and a default administrator were enabled. | Explicit owner setup, closed registration, custom roles, module and page action permission editor, employee overrides and revocable sessions |
| Products | CRUD, generated GUID, active SKU uniqueness, price, cost, stock balance, soft deletion | Existing product records and routes retained with permission checks and cost redaction |
| UI | Next.js 16 App Router, React 19, TypeScript, Tailwind 4, Axios, Lucide, reusable form components | Sign-in, guarded workspace, employees, role editor and restaurant settings |
| Database | PostgreSQL 17 in Compose, EF model, startup schema creation and legacy repair SQL | Baseline and Phase 1 migrations with an explicit legacy adoption procedure |
| Verification | xUnit project scaffold, ESLint, pnpm lockfile; Docker development stack | Regression tests and a disposable PostgreSQL test procedure |

The current model also includes profiles, translations, navigation menus, OTP, password resets, audit details, and activity records. Several are schema-only. ASP.NET Core SignalR delivers live updates to operational displays and guest sessions.

Phase 2 adds bilingual restaurant catalog management, product variants, modifier groups, and preparation stations with employee assignments. Existing products use the same IDs, selling prices, cost redaction and stock balance. Owners grant catalog actions through dynamic roles.

Phase 3 adds dining areas, table management, printable menu QR codes and seating-specific ordering QR codes. Staff manage the table lifecycle using the same dynamic role permissions as other workspaces.

Phase 4 adds the guest menu, independent carts, server-confirmed quotes, retry-safe submissions, personal order history and the shared table bill. Staff can view and reject pending orders through dynamically granted actions.

Phase 5 adds fulfillment, station displays, waiter service, live updates and DIRECT stock deductions on confirmation.

Phase 6 adds the cashier POS, employee-entered orders, invoice snapshots, allocated payments, refunds and thermal receipts. Checkout settles the session and moves the table to cleaning.

Phase 7 adds the shared DIRECT stock ledger, live low-stock indicators, supplier management and purchase receiving.

Phase 8 adds operating expenses, cashier shift reconciliation in USD and KHR, dashboard metrics, and reports with Excel and PDF output.

See [implementation roadmap](IMPLEMENTATION_ROADMAP.md) for later delivery and [database design](DATABASE_DESIGN.md) for entity reuse.
