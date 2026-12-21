# User flows

## Phase 1 employee onboarding

1. The operator configures a JWT signing key and first-owner credentials through deployment secrets. An upgrade can explicitly identify an existing account and replace its password during owner adoption.
2. The owner signs in at `/login`, opens `/settings`, and saves restaurant, billing and ordering preferences.
3. At `/roles`, the owner creates a named role and checks the permissions the role should have by module, submodule, page and action.
4. At `/employees`, the owner creates or enrolls an employee, assigns the role, and optionally configures individual allows and denies.
5. A staff member signs in and sees permitted pages. Role edits apply to active staff sessions. Deactivation and password replacement revoke sessions.

## Phase 2 catalog setup

1. The owner grants catalog view and action permissions to a role, then assigns the role to an employee.
2. Under **Categories**, organize the menu and set display order.
3. Under **Preparation stations**, use Kitchen, Bar, Dessert or a custom station. Authorized employees can assign staff.
4. Under **Modifiers**, add groups such as sugar, ice, or toppings. Set minimum selections to zero for optional groups or a positive number for required groups, then set the maximum and any price additions.
5. Under **Products**, set localized names, availability, prices, stock mode, preparation time, featured status, category and station. Attach modifier groups in the order customers should see them.
6. Under **Variants**, choose a product and enter its variant SKU and full selling price.

## Phase 3 opening and closing a table

1. Set up active dining areas and numbers in **Dining areas** and **Tables**.
2. In **Tables**, preview, print or download the table QR code, then place it at the physical table.
3. Open an available table and share its temporary PIN. Guests scan the printed QR, enter the PIN, and can open their table session without an account. Generate a new PIN when the joining window has expired.
4. Staff may transfer the session to an available table or merge it into a different open session. Current guest credentials follow the session. The vacated table goes to cleaning.
5. Request the bill, close or cancel the session, and mark the table ready after cleaning. The same QR code works for the next group.

## Phase 4 from menu to table bill

1. Join a table with its QR and PIN. Open the menu in English or Khmer and browse categories or search by name.
2. Choose a product, variant and modifiers. Set quantity and instructions, then add it to your cart. Review or edit the cart and request current prices.
3. Submit the reviewed order. If the connection is interrupted, retry the saved submission to recover the same order.
4. View its status under **My orders**. Open **Table bill** to see the shared total. Any guest at the table can request the bill when the group is done.
5. Employees with **Orders** access can see the queue. An employee with rejection permission can reject a pending order with a reason. The guest sees the updated status, and the shared bill updates.

## Phase 5 station and waiter flow

1. Grant a role the relevant Orders, Kitchen, Bar or Waiter actions. Assign preparation staff to stations under **Preparation stations**.
2. Submit an order from a guest session with an item routed to Kitchen and another routed to Bar. Staff confirm it in **Orders**. Check the resulting balance for each DIRECT item in **Products**.
3. Open **Kitchen** and **Bar** in separate staff sessions. Prepare and mark items ready individually or mark a station ticket ready. Each screen shows tickets for its assigned stations.
4. Open **Waiter** and mark the ready items served. In the guest's **My orders**, follow the latest status. Review order and line changes under **History** in **Orders**.
5. From the guest's **Service** screen, request water or call a waiter. A waiter acknowledges and completes it. Use **Table bill** to send a bill request to the same queue.

```mermaid
sequenceDiagram
    participant Staff
    participant Guest
    participant API
    participant Station
    Staff->>API: Open physical table
    Guest->>API: Scan QR and submit join PIN
    API-->>Guest: Session-bound credential
    Guest->>API: Submit cart with idempotency key
    Staff->>API: Confirm order
    API-->>Station: Invalidate station queue after commit
    Station->>API: Prepare and mark items ready
    Staff->>API: Mark served
    Guest->>API: Request bill
    API-->>Staff: Live waiter queue update
```

Planned cashier flow includes selecting a table, allocating all or part of its invoice, registering one or more tenders, printing and reprinting, then closing the table once eligible. Waiters use the table grid and service queue for requests and ready items.
