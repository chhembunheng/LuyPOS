# User flows

## Phase 1 employee onboarding

1. The operator configures a JWT signing key and first-owner credentials through deployment secrets. An upgrade can explicitly identify an existing account and replace its password during owner adoption.
2. The owner signs in at `/login`, opens `/settings`, and saves restaurant, billing and ordering preferences.
3. At `/roles`, the owner creates a named role and checks the permissions the role should have by module, submodule, page and action.
4. At `/employees`, the owner creates or enrolls an employee, assigns their roles, and optionally configures individual allows and denies through the API. Under **Branches**, assign employees to their locations.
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
2. In **Tables**, print the **Table QR** and place it at the physical table. Guests can browse the menu and add items to the cart.
3. Place the first order to open the table automatically. The cart calculates its server quote automatically. Other guests at the same table can submit additional orders without an account.
4. Staff may transfer the session to an available table or merge it into a different open session. Current guest credentials follow the session. The vacated table goes to cleaning.
5. Request the bill and check out after payment. The table becomes available and guest access for the previous session expires. The printed Table QR works for the next group.

## Phase 4 from menu to table bill

1. Scan the printed Table QR. Browse the menu in an enabled language, filter by category or search by name.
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
    Guest->>API: Scan the table QR and review cart
    Guest->>API: Submit cart with idempotency key
    API-->>Guest: Open or join table and issue guest credential
    Staff->>API: Confirm order
    API-->>Station: Invalidate station queue after commit
    Station->>API: Prepare and mark items ready
    Staff->>API: Mark served
    Guest->>API: Request bill
    API-->>Staff: Live waiter queue update
```

## Phase 6 cashier and checkout

1. In **Cashier POS**, select an open table or open an available table. Choose **New takeaway** for a counter order. Use **Manual order** to select products, variants, modifiers and quantities. Review the quote and place the order. Pending manual orders can be loaded by order number and replaced.
2. Confirm the order and complete preparation and service. Kitchen and Bar can print active station tickets from their queues.
3. In **Cashier POS**, issue the invoice. An employee with the discount action can enter a fixed discount and reason.
4. Open the invoice. Choose a table balance, specific items, an individual order or an equal share. Repeat with another tender to split or finish the invoice.
5. For manual KHQR, confirm that funds and the exact amount appear in the merchant account. Enter the amount and merchant transaction reference before recording the payment.
6. Check out the settled table. Select **Print receipt** or **Print payment**, choose 58 mm or 80 mm, and select matching paper in the printer dialog. Use **Invoices** to find and reprint settled receipts.
7. An authorized employee opens a payment in invoice history and reviews the refund amount in its original tender currency. Return the funds and record the refund with its reason and the merchant reference for electronic tenders.

## Phase 7 inventory and purchasing

1. Set a product's stock mode to **Direct** in **Products**, with its reorder threshold and any authorized opening quantity.
2. In **Inventory**, check stock on hand, reservations and available quantity. Select **Low stock only** to see products to reorder.
3. Use **Adjust stock** to record stock in, stock out, a count difference, damage or expiry. Enter the quantity and reason. Use **History** to inspect the movement, employee and source.
4. Create a supplier and a purchase draft. Choose the supplier, supplier reference, date, DIRECT products, quantities and costs. Save the draft and review its total.
5. Select **Receive purchase** when the delivery arrives. **Stock movements** shows the received quantities against the purchase. Confirm a guest order for the same product to see how its sale uses the same ledger.

## Phase 8 finance and reporting

1. In **Cashier shifts**, start a shift and enter the opening USD and KHR cash counts. The same page is linked from **Cashier POS** for authorized staff.
2. Record cash sales or refunds in the normal invoice workflow. Use the shift page to log manual cash in or out and **Expenses** to record operating costs. Choose the drawer option for costs paid from the open till.
3. Count both currencies and enter the actual amounts when closing the shift. Review any difference against the expected balance and the recorded movements.
4. Review the available operations, sales, expense, profit and inventory metrics on **Dashboard**.
5. In **Reports**, choose a report and business-date range. Choose **Download Excel** for the workbook or **Print or save PDF** and select the PDF destination in the browser dialog.
