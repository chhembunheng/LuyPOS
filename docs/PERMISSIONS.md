# Permissions

OWNER is the protected installation role. It holds all capabilities, can create roles and assign employee access, and retains at least one active holder. Administrator and Admin roles are protected from editing. STAFF is the editable built-in starting role. An owner can also edit other custom roles. Employees can have several business roles and inherit the union of those grants. Owners can access every active branch. Other employees access only their assigned branches. Existing individual grants remain effective until employee access is saved through the role-based workspace.

An owner can delete an unprotected role after every employee assigned to it has been reassigned. Disabled employees still count as assignments. Deleted roles are removed from the role picker while their historical records are retained.

```mermaid
flowchart LR
    Module --> Submodule --> Page --> Action[Page action]
    Page --> Permission
    Action --> Permission
    Role[Custom role] --> RolePermission[Role permission]
    RolePermission --> Permission
    Employee --> AssignedRole[Employee role] --> Role
    Employee --> Override[Individual allow or deny] --> Permission
```

The four catalog levels use existing `menus` rows distinguished by `kind`. `menu_permissions` groups stable permission slugs for the role editor. `role_permissions` stores the owner's selections. `user_roles` stores the assignment. `user_permissions` stores direct allow and deny overrides. An explicit deny wins over a role grant or individual allow. Only active links and permissions count. API requests resolve the latest grants from PostgreSQL, so role edits apply to existing access sessions.

## Page and action mapping

| Module / page | Access and actions |
| --- | --- |
| Management / Dashboard | dashboard.view |
| Management / Employees | staff.view, staff.update, staff.deactivate. staff.create is owner-only. |
| Administration / Roles | role.manage is owner-only. |
| Administration / Menu Management | menu.view and menu.update are owner-only. The page creates, renames, moves, reorders and deletes shared navigation items and edits icons. Pages can link to existing workspace routes, and page actions can link to registered permissions. Removing navigation items retains existing role grants. Dashboard, Roles and Menu Management are protected navigation destinations. |
| Administration / Branches | branch.view, branch.create, branch.update and branch.assign are owner-only. New production permissions must be enabled by the owner. |
| Management / Restaurant settings | setting.manage |
| Catalog / Products | product.view for listing and details. product.create, product.update, product.delete gate writes. product.cost.view gates reading and writing cost. |
| Catalog / Categories | category.view, category.create, category.update, category.delete |
| Catalog / Modifiers | modifier.view, modifier.create, modifier.update, modifier.delete |
| Catalog / Variants | variant.view, variant.create, variant.update, variant.delete |
| Catalog / Preparation stations | station.view, station.create, station.update, station.delete, station.assign |
| Service / Dining areas | area.view, area.create, area.update, area.delete |
| Service / Tables | table.view for the dashboard and details. table.manage for table definitions and idle state. |
| Service / Table QR | table.qr.view for preview, download and print. table.qr.rotate to replace the public identifier. |
| Service / Session actions | table.open, table.pin (show ordering QR), table.bill, table.close, table.transfer, table.merge, table.clean |
| Service / Orders | order.view for the queue, details and history. order.confirm, order.reject, order.cancel and order.serve gate individual actions. |
| Service / Kitchen and Bar | kitchen.view, kitchen.prepare, kitchen.ready, bar.view, bar.prepare, bar.ready. |
| Service / Waiter | service.view, service.acknowledge, service.complete and service.cancel. Ready items and serving also use order.serve. |
| Finance / Payments | payment.view for invoice history, detail and receipts. payment.create issues invoices and records payments. payment.khqr confirms manual KHQR with payment.create. payment.refund allows refund quotes and records. |
| Finance / Discounts | discount.apply allows invoice discounts when the employee can issue the invoice. |
| Finance / Expenses | expense.view for expense history. expense.manage additionally permits recording and voiding expenses. |
| Finance / Cashier shifts | shift.view for own shift history and drawer entries. shift.open, shift.cash and shift.close gate changes to the employee's own shift. shift.all extends list, detail and report access to other employees. |
| Finance / Reports | report.view opens the reports workspace. report.revenue enables sales, products, categories, employee collections, payment mix and refunds. Profit and loss requires report.revenue and report.profit. Other reports use the matching inventory.view, expense.view, order.view or shift.view grant. report.export additionally enables Excel and the print/PDF view. |
| Dashboard | dashboard.view opens the dashboard. Revenue, profit, expense and inventory grants control the corresponding metrics. product.cost.view controls inventory valuation. |
| Cashier POS | table.view plus order.create, order.update or payment.view opens the workspace. Existing table actions open, request the bill and check out a paid table. order.create and order.update gate manual orders and pending manual revisions respectively. |
| Stock / Inventory | inventory.view for balances, low-stock alerts and movement history. inventory.manage for adjustments and positive DIRECT opening quantities. product.cost.view for inventory valuation. |
| Stock / Suppliers | supplier.view, supplier.create, supplier.update and supplier.archive. |
| Stock / Purchases | purchase.view, purchase.create, purchase.update, purchase.receive and purchase.cancel. Purchase access includes vendor unit costs. |
| Later workspaces | Audit log access uses audit.view. |

Role owners grant each catalog action through **Roles and permissions**. Variant access includes the minimal product identity needed to select a parent. Product access includes the active assignment names needed in the product editor. Definition endpoints and cost fields require their corresponding permission.

Guests use a separate table-session credential and have no employee grants. Table access is checked on every protected guest request.

Guests can browse, quote, submit and request the bill through their table admission. Orders are scoped to the submitting guest and follow the current session after a transfer or merge. Shared totals include all chargeable orders on that session. The staff order workspace uses the existing dynamic permission catalog.

Preparation staff need both the relevant page or action grant and a station assignment. The Kitchen view can cover Kitchen, Dessert and custom stations. The Bar view covers Bar stations. Owners can access all eligible stations. Station assignment and permission changes are checked on API requests and before live notifications are delivered.

The new KHQR action starts disabled in production. Save an enabled KHQR method in **Restaurant settings** to make the action assignable. In other environments the action is assignable from startup. The restaurant's enabled methods control accepted tenders in every environment.

New Suppliers, Purchases, Cashier shifts, report export and Menu Management capabilities start disabled in production. An owner can enable the desired capabilities in **Roles and permissions** and then assign the enabled actions to staff roles. They are available for assignment on first startup in other environments.

Owner-only actions also include role assignment, password reset, allowing a deactivated user to sign in again, legacy enrollment, and modifying owner accounts. A last-owner check protects deactivation and demotion.

Cashier, Waiter, Kitchen, Bartender, Inventory Staff and Manager are preset permission collections supported by the API. The employee workspace assigns one reusable role, with role-level permission edits inherited live.
