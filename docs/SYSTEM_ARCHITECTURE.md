# System architecture

```mermaid
flowchart LR
    Browser[Employee browser] --> Next[Next.js pages and same-origin routes]
    Next -->|JWT bearer| Api[ASP.NET Core controllers and authorization]
    Api --> Services[Feature services]
    Services --> Repositories[Scoped repositories and EF Core]
    Repositories --> Pg[(PostgreSQL)]
    Guest[QR guest] --> Next
    Next -->|Separate guest credential| GuestApi[Dining guest API]
    GuestApi --> Services
    Services -.->|After commit| Hub[SignalR publisher and authorized groups]
    Hub -.->|Staff and guest connections| Next
```

The Next server keeps the staff access token in an HTTP-only same-origin cookie. It calls the backend with the bearer token, checks live access before rendering protected pages, and forwards mutations through same-origin endpoints. API policies recheck active sessions and grants. The guest path uses its own HTTP-only cookie and a dedicated API scheme that resolves the current table session on each protected request.

Controllers handle HTTP behavior. Services enforce business rules and own transaction boundaries. Repositories use the existing `LuyPosDbContext`. Responses are DTOs. Docker Compose runs the existing API, UI and PostgreSQL services with a persistent development volume. Production deployments must configure separate secrets and HTTPS for the browser and protect the backend transport.

Backend modules group domain, application, infrastructure and presentation code under `Modules`. Identity resolves employees' live access. Catalog owns menu definitions, preparation station assignments and product balances. Dining owns areas, physical tables, QR identity and temporary guest sessions. Ordering owns menu projections, server pricing, order fulfillment and shared totals. Service Desk owns waiter requests. Restaurant Settings supplies the installation configuration. Shared EF migrations stay in `Infrastructure/Persistence`. The frontend keeps Next.js route entry points in `src/app` and feature implementations in `src/features`.

SignalR sends invalidations after commit to live staff, station and guest-session groups. The server revalidates current permissions, assignments and guest admissions before delivery. The Next.js proxy forwards SignalR long-poll requests using the appropriate HTTP-only cookie. Clients fetch current API state after reconnecting and use periodic refresh when live delivery is interrupted. Connected client tracking is local to the API process, matching the single-API deployment in Docker Compose.

Billing owns immutable invoice snapshots, tender allocations, refund reversals and checkout. Its checkout uses the same dining transaction boundary as ordering and table operations. The payment provider contract allows a future verified gateway. The current provider records staff-verified tenders. Invoice and station print views read through existing authorization and open the browser print dialog.

Inventory owns DIRECT movement history, supplier records and purchase receipts. Catalog owns the product balance, and Ordering calls the Inventory stock contract for sales and eligible returns. Manual adjustments and purchase receiving share the catalog transaction lock with confirmation. Inventory notifications are sent after commit to staff holding the inventory view grant.

Finance owns operating expenses, cashier shifts and their reconciliation ledger. Billing calls the cash journal contract in the same transaction as a successful payment or refund. Finance reports read invoice, tender, order and stock records using restaurant business-day boundaries. The API applies each report's dynamic permission to both its data and Excel export. The Next.js print route renders the same authorized data for printing and saving to PDF.
