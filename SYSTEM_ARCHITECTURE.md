# System architecture

```mermaid
flowchart LR
    Browser[Employee browser] --> Next[Next.js pages and same-origin routes]
    Next -->|JWT bearer| API[ASP.NET Core presentation and authorization]
    API --> Application[Module application services]
    Application --> Domain[Domain rules]
    Application --> Contracts[Repository interfaces]
    Contracts --> EF[Infrastructure repository implementations]
    EF --> Pg[(PostgreSQL)]
    Guest[QR guest] --> Next
    Next -->|Guest credential| API
    Application -.->|After commit| Hub[SignalR publisher]
    Hub -.->|Workspace invalidation| Next
```

## Domain-oriented folders

| Module | Domain and ownership |
| --- | --- |
| Identity | Employee accounts, business roles, capability catalog, permissions, access sessions and authorization. Existing translation, navigation and audit records are reused. |
| RestaurantSettings | Installation-wide restaurant identity, currency, languages, receipt preferences and ordering defaults. |
| Catalog | Products, categories, variants, modifiers, preparation stations and product balances. |
| Dining | Dining areas, physical tables, QR access and temporary guest sessions. |
| Ordering | Guest menu, pricing, order state, preparation and shared table totals. |
| Billing | Invoice snapshots, allocated tenders, refund reversals and checkout. |
| Inventory | DIRECT movement ledger, stock adjustments, suppliers and purchase receiving. |
| ServiceDesk | Guest requests and waiter handling. |

Within each backend module, `Domain` holds entity rules and access decisions, `Application` owns use cases and persistence contracts, `Infrastructure` implements those contracts, and `Presentation` hosts HTTP adapters. Shared persistence retains one DbContext and migration history. Frontend route entry points are in `src/app`, with role, employee and settings screens in `src/features`.

The Next server keeps the staff access token in an HTTP-only same-origin cookie. It calls the backend with the bearer token. The server checks live access before rendering protected pages. API policies independently recheck sessions, employee state and grants.

Docker Compose runs the API, UI and PostgreSQL with a persistent development volume. Production deployments configure separate secrets and HTTPS. SignalR sends notifications to authorized staff, stations and table sessions after commit. Reconnecting clients fetch current data through the APIs.
