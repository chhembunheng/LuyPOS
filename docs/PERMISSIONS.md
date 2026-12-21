# Permissions

OWNER is the protected installation role. It holds all capabilities, can create roles and assign employee access, and retains at least one active holder. STAFF is the built-in starting role. Custom roles are named and edited by an owner. Each employee has one assigned business role and can have individual allow or deny overrides.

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
| Management / Roles | role.manage is owner-only. |
| Management / Restaurant settings | setting.manage |
| Catalog / Products | product.view for listing and details. product.create, product.update, product.delete gate writes. product.cost.view gates reading and writing cost. |
| Catalog / Categories | category.view, category.create, category.update, category.delete |
| Catalog / Modifiers | modifier.view, modifier.create, modifier.update, modifier.delete |
| Catalog / Variants | variant.view, variant.create, variant.update, variant.delete |
| Catalog / Preparation stations | station.view, station.create, station.update, station.delete, station.assign |
| Service / Dining areas | area.view, area.create, area.update, area.delete |
| Service / Tables | table.view for the dashboard and details. table.manage for table definitions and idle state. |
| Service / Table QR | table.qr.view for preview, download and print. table.qr.rotate to replace the public identifier. |
| Service / Session actions | table.open, table.pin, table.bill, table.close, table.transfer, table.merge, table.clean |
| Service / Orders | order.view for the queue, details and history. order.confirm, order.reject, order.cancel and order.serve gate individual actions. |
| Service / Kitchen and Bar | kitchen.view, kitchen.prepare, kitchen.ready, bar.view, bar.prepare, bar.ready. |
| Service / Waiter | service.view, service.acknowledge, service.complete and service.cancel. Ready items and serving also use order.serve. |
| Later workspaces | Permissions are grouped for payments, finance, inventory, reports and audit. |

Role owners grant each catalog action through **Roles and permissions**. Variant access includes the minimal product identity needed to select a parent. Product access includes the active assignment names needed in the product editor. Definition endpoints and cost fields require their corresponding permission.

Guests use a separate table-session credential and have no employee grants. Table access is checked on every protected guest request.

Guests can browse, quote, submit and request the bill through their table admission. Orders are scoped to the submitting guest and follow the current session after a transfer or merge. Shared totals include all chargeable orders on that session. The staff order workspace uses the existing dynamic permission catalog.

Preparation staff need both the relevant page or action grant and a station assignment. The Kitchen view can cover Kitchen, Dessert and custom stations. The Bar view covers Bar stations. Owners can access all eligible stations. Station assignment and permission changes are checked on API requests and before live notifications are delivered.

Owner-only actions also include role assignment, password reset, allowing a deactivated user to sign in again, legacy enrollment, and modifying owner accounts. A last-owner check protects deactivation and demotion.

Cashier, Waiter, Kitchen, Bartender, Inventory Staff and Manager are preset permission collections. Owners can apply multiple presets to an employee's overrides and adjust the resulting grants. A custom role can be reused across employees, with role-level edits inherited live.
