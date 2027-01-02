# LuyPOS

LuyPOS is a restaurant POS for one business with multiple branches in one PostgreSQL database. Owners configure branches and employee memberships, and each operational workspace is scoped to the selected branch. Guests scan the printed table QR to browse, customize products and submit orders. The first valid order automatically opens the table and subsequent orders join its active dining session.

## Stack and structure

- Backend uses ASP.NET Core Web API, .NET 10, EF Core/Npgsql and xUnit.
- Frontend uses Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, Axios, Lucide, ESLint and pnpm.
- Docker Compose runs PostgreSQL 17, the API and the frontend.

```text
backend/src/LuyPOS.Api/
  Modules/
    Identity/              Employee sessions, roles, access and capability hierarchy
    Catalog/               Products, categories, variants, modifiers and stations
    Dining/                Areas, tables, QR codes, table sessions and guests
    Ordering/              Guest menu, server pricing, fulfillment and shared totals
    Billing/               Invoice snapshots, tender allocations, refunds and checkout
    Inventory/             DIRECT movements, stock adjustments, suppliers and purchasing
    Finance/               Expenses, cashier shifts, dashboard metrics and reporting
    ServiceDesk/           Guest requests and waiter queue
    RestaurantSettings/    Singleton configuration
      Domain/
      Application/
      Infrastructure/
      Presentation/
  Infrastructure/         EF persistence, migrations, HTTP middleware and SignalR
  Shared/                 Common domain and application types
frontend/src/
  app/                    Next.js routes and same-origin API handlers
  features/               Employee, guest and restaurant workspaces
  components/ui/          Shared controls
docs/                     Architecture, runbooks and roadmap
```

## First startup with Docker

1. Copy `.env.example` to `.env`. Set a unique database password, a random signing secret of at least 32 bytes, and the initial owner's username, email and password. Use an owner password of at least 8 characters. Use the actual browser origin for `LUYPOS_APP_ORIGIN`.
2. Start the stack with `docker compose up -d --build`. The development API applies migrations on startup. The frontend is at [http://localhost:3001](http://localhost:3001), the local API at [http://localhost:5178](http://localhost:5178), and PostgreSQL at loopback port 5433.
3. Sign in and open **Roles and permissions → Create role**. Select the relevant page and action permissions and save. Assign the role from **Employees**, and use **Restaurant settings** to configure the installation.
4. Remove bootstrap inputs from deployment configuration after the first successful sign-in. Subsequent boots never reapply those inputs once the OWNER assignment exists.

In an existing installation, keep the database connection password for the current PostgreSQL volume. For production, store secret values in the deployment secret store and serve the frontend over HTTPS. Run migrations before starting the production API. Set frontend `APP_ORIGIN` and backend `Dining__PublicOrigin` to the same public HTTPS origin. The frontend uses it for same-origin cookies and mutations. The backend uses it in the generated QR image. Compose passes `LUYPOS_APP_ORIGIN` to both services.

Compose uses separate volumes for the container's API build outputs. Windows builds and the container file watcher can work against the same source directory.

## Run locally without API or frontend containers

Set `ConnectionStrings__DefaultConnection`, `AppSettings__JwtSecretKey`, and the optional first-run values `Bootstrap__Owner__Username`, `Bootstrap__Owner__Email` and `Bootstrap__Owner__Password` in your local shell. Set `API_BASE_URL`, `APP_ORIGIN` and `Dining__PublicOrigin` when using a different address from the defaults. For QR testing on a phone, use a reachable LAN address for the frontend origin. Localhost on the phone refers to the phone itself.

```powershell
docker compose up -d postgres
dotnet run --project backend/src/LuyPOS.Api
cd frontend
pnpm install --frozen-lockfile
pnpm dev
```

## Romduol Eatery demo menu

The local demo loader adds the sample USD menu, priced choices, and six sample tables. Run it after starting a local development API with an owner account. The loader can be rerun to resume an interrupted import. [Original sample menu source](https://nickrestaurant.com/all-menu-2/)

```powershell
pwsh -File backend/scripts/seed-romduol-menu.ps1 -ValidateOnly
pwsh -File backend/scripts/seed-romduol-menu.ps1
```

## Romduol demo staff

For a local Romduol Eatery installation, set `LUYPOS_DEMO_STAFF_PASSWORD` in the local `.env` file, then run:

```powershell
docker compose up -d --no-deps backend
```

Six demo employees are seeded with bilingual names and the existing operational permission presets. Their usernames are `manager`, `cashier`, `waiter`, `kitchen`, `bartender`, and `inventory`. Each receives the configured temporary password at creation, an active main-branch assignment, and preparation-station access where applicable. Repeated startup preserves existing passwords and access. Demo accounts are never seeded in Production.
## Existing installations

1. Stop the old API and back up the database. Test the upgrade on a restored copy. Preserve the PostgreSQL volume.
2. For a database made by the older application without EF migration history, generate the reference baseline using the command below and apply it to a disposable empty database. Compare its schema with your old database using `pg_dump --schema-only --no-owner --no-privileges`. Reconcile differences in app tables, indexes, constraints and column definitions before marking the baseline. The adoption script checks the expected tables and prior GUID and security column fixes. A pre-existing `pgcrypto` extension may remain.
3. Against the verified legacy database, run `psql -X -f backend/scripts/adopt-existing-schema.sql` using that database's connection configuration. The script inserts the baseline history row and preserves business rows. For a fresh database, skip the adoption script.
4. Set the target connection and run the migration update below. Create a new owner with a unique identity, or set `Bootstrap__Owner__ExistingUserId` and a replacement password to explicitly adopt a reviewed legacy user. Existing accounts without a business role appear as pending enrollment under **Employees**. Enrollment requires a replacement password.
5. Sign in with the owner account and verify that existing products remain available. Existing staff must sign in to create a new access session.

```powershell
dotnet ef migrations script 0 ExistingSchema --project backend/src/LuyPOS.Api
dotnet ef database update --project backend/src/LuyPOS.Api
dotnet ef migrations has-pending-model-changes --project backend/src/LuyPOS.Api
```

## Verification

Use a disposable PostgreSQL server and set `LUYPOS_TEST_POSTGRES` to an administrative connection for that server. The integration tests create and clean up randomly named test databases. They report skipped when the connection is absent.

```powershell
dotnet build backend/LuyPOS.slnx
dotnet test backend/LuyPOS.slnx
cd frontend
pnpm install --frozen-lockfile
pnpm lint
pnpm test
pnpm build
```

The HTTP workflow tests also run when `LUYPOS_FRONTEND_TEST_ORIGIN`, `LUYPOS_FRONTEND_TEST_OWNER` and `LUYPOS_FRONTEND_TEST_PASSWORD` identify a disposable installation. They create test catalog and dining records, place guest orders, create staff roles, and change a restaurant setting.

To verify Phase 2 manually, grant catalog permissions in **Roles and permissions**, create a category and modifier group, and attach both to a product. Assign a station, add a variant, then sign in as an employee with the role and check the available actions.

To verify guest ordering, print the **Table QR** from **Tables**. Scan it on two phones and submit an order from each. The table remains available while guests browse and becomes occupied on the first successful submission. After checkout, the same printed QR can be used for a new dining session. Existing seating-specific ordering QR codes remain supported until their sessions end.

To verify Phase 4 manually, join the same table from two guest browsers. Add a product with a variant and modifier, review the server quote and submit. Verify **My orders** on both browsers and the shared amount under **Table bill**. Use an employee role with **Orders** permission to see the incoming ticket.

To verify Phase 5 manually, confirm a guest order containing a DIRECT product and check the item quantity against the stock balance in **Products**. In separate sessions, move tickets through **Kitchen** or **Bar**, mark the items served in **Waiter**, and follow their live progress in **My orders**. Send a request from the guest's **Service** page and complete it in **Waiter**.

To verify Phase 6 manually, open a table in **Cashier POS**, place and fulfill a manual order, issue the invoice, and record a partial payment followed by the remainder. Check out, confirm the table becomes available, and reprint through **Invoices**. Use **New takeaway** to place an order without opening a physical table. For manual KHQR, first enable KHQR in **Restaurant settings** and grant the cashier the KHQR action through **Roles and permissions**. Choose the matching 58 mm or 80 mm paper in the printer dialog.

To verify branch isolation, open **Administration → Branches**, create another branch and assign employees. Switch to that branch from the workspace header and configure its products, stations, inventory and dining tables. Return to the main branch to see its separate records and reports. Restaurant settings, role definitions and menu management are shared across the business. Existing operational records and employees are assigned to the main branch during the upgrade.

To verify Phase 7 manually, set a product to **Direct** and create a supplier and purchase. Save the purchase as a draft, then receive it. Confirm a guest order for the same product and review both movements in **Inventory**. Check the low-stock filter and record a damage or expiry adjustment. In production, an owner enables the required Suppliers and Purchases capabilities in **Roles and permissions** before assigning them.

To verify Phase 8, open a cashier shift with an opening count, take a cash payment, and record a drawer expense. Reconcile and close the shift with the actual cash count. Open **Reports**, select a date range and download Excel or choose **Print or save PDF**. In production, an owner enables the shift and report export capabilities in **Roles and permissions** before assigning them.

See the [roadmap](docs/IMPLEMENTATION_ROADMAP.md), [permission model](docs/PERMISSIONS.md), [API endpoints](docs/API_ENDPOINTS.md), and [database design](docs/DATABASE_DESIGN.md).
