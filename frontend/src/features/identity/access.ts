import { invoiceRoute, posRoute, waiterRoute } from "../billing/routes.ts";
import { inventoryRoutes } from "../inventory/routes.ts";
import { menuManagementRoute } from "./role-routes.ts";
import type { CapabilityNode } from "./role-types";
import { financeRoutes } from "../finance/routes.ts";
import { catalogRoutes } from "../catalog/routes.ts";

export { catalogRoutes } from "../catalog/routes.ts";

export type EmployeeSession = {
  id: number;
  username: string;
  role: string;
  permissions: string[];
  avatar?: string | null;
  branchId?: number;
};

export const diningRoutes = {
  areas: { page: "/dining-areas", resource: "dining-areas", permission: "area", label: "Dining areas" },
  tables: { page: "/tables", resource: "tables", permission: "table", label: "Tables" },
} as const;
export const orderRoute = { page: "/orders", resource: "orders", permission: "order.view" } as const;

export const cashierWorkspace = { href: posRoute, label: "Cashier POS", permission: "table.view", group: "Service",
  anyOf: ["order.create", "order.update", "payment.view"] } as const;

export const workspaceGroups = ["Service", "Catalog", "Inventory", "Finance", "Administration"] as const;
export type WorkspaceGroup = string;

type Workspace = {
  href: string;
  label: string;
  permission: string;
  group?: WorkspaceGroup;
  anyOf?: readonly string[];
};

export const dashboardRoute = "/dashboard";

export const workspaces: Workspace[] = [
  { href: dashboardRoute, label: "Dashboard", permission: "dashboard.view" },
  { href: "/employees", label: "Employees", permission: "staff.view", group: "Administration" },
  { href: "/roles", label: "Roles and permissions", permission: "role.manage", group: "Administration" },
  { href: menuManagementRoute, label: "Menu Management", permission: "menu.view", group: "Administration" },
  ...Object.values(catalogRoutes).map(({ page, label, permission }) => ({
    href: page, label, permission: `${permission}.view`, group: "Catalog" as const,
  })),
  ...Object.values(diningRoutes).map(({ page, label, permission }) => ({
    href: page, label, permission: `${permission}.view`, group: "Service" as const,
  })),
  { href: orderRoute.page, label: "Orders", permission: orderRoute.permission, group: "Service" },
  cashierWorkspace,
  { href: invoiceRoute, label: "Invoices", permission: "payment.view", group: "Service" },
  { href: inventoryRoutes.stock, label: "Inventory", permission: "inventory.view", group: "Inventory" },
  { href: inventoryRoutes.suppliers, label: "Suppliers", permission: "supplier.view", group: "Inventory" },
  { href: inventoryRoutes.purchases, label: "Purchases", permission: "purchase.view", group: "Inventory" },
  { href: financeRoutes.expenses, label: "Operating expenses", permission: "expense.view", group: "Finance" },
  { href: financeRoutes.shifts, label: "Cashier shifts", permission: "shift.view", group: "Finance" },
  { href: financeRoutes.reports, label: "Reports", permission: "report.view", group: "Finance" },
  { href: "/kitchen", label: "Kitchen", permission: "kitchen.view", group: "Service" },
  { href: "/bar", label: "Bar", permission: "bar.view", group: "Service" },
  { href: waiterRoute, label: "Waiter", permission: "service.view", group: "Service" },
  { href: "/settings", label: "Restaurant settings", permission: "setting.manage", group: "Administration" },
  { href: "/branches", label: "Branches", permission: "branch.view", group: "Administration" },
];

export function can(session: EmployeeSession, permission: string) {
  const requiresActiveGrant = permission.startsWith("supplier.") || permission.startsWith("purchase.") ||
    permission.startsWith("shift.") || permission.startsWith("menu.") || permission.startsWith("branch.") || permission === "payment.khqr" || permission === "report.export";
  return session.permissions.includes(permission) || (session.role === "OWNER" && !requiresActiveGrant);
}

export function canOpenWorkspace(session: EmployeeSession, workspace: Workspace) {
  return (![menuManagementRoute, "/branches"].includes(workspace.href) || session.role === "OWNER") && can(session, workspace.permission) && (!workspace.anyOf || workspace.anyOf.some(permission => can(session, permission)));
}

export type WorkspaceLink = Pick<Workspace, "href" | "label" | "group"> & { groupKey?: string; submenu?: string; submenuKey?: string; icon?: string | null; groupIcon?: string | null; submenuIcon?: string | null; customGroup?: boolean; customLabel?: boolean };

export function getWorkspaceLinks(session: EmployeeSession): WorkspaceLink[] {
  return workspaces.filter(workspace => canOpenWorkspace(session, workspace)).map(({ href, label, group }) => ({ href, label, group }));
}

export function activeWorkspace(links: WorkspaceLink[], pathname: string) {
  return links.reduce<WorkspaceLink | undefined>((active, link) => {
    const matches = pathname === link.href || pathname.startsWith(link.href + "/");
    return matches && (!active || link.href.length > active.href.length) ? link : active;
  }, undefined);
}

export function workspaceMenuLabel(label: string): string {
  return label === "Management" ? "Administration" : label === "Stock" ? "Inventory" : label;
}

export function workspaceMenuDefaultIcon(node: CapabilityNode): string | undefined {
  const defaults: Record<string, string> = { management: "shield-check", service: "utensils", catalog: "layout-grid", finance: "wallet", stock: "package" };
  return node.slug?.startsWith("access-catalog.") ? defaults[node.slug.split(".")[1]] : undefined;
}

export function workspaceSubmenuLabel(label: string): string {
  const labels: Record<string, string> = {
    "Employees and access": "Team & access", Configuration: "Settings", "Menu setup": "Menu & items",
    Preparation: "Kitchen setup", "Dining room": "Tables & orders", "Preparation stations": "Kitchen & bar",
    "Point of sale": "Checkout", "Operating expenses": "Costs", Reporting: "Analytics",
    "Inventory control": "Stock control", Purchasing: "Suppliers & purchases",
  };
  return labels[label] ?? label;
}

export function workspaceNodeLabel(node: CapabilityNode): string {
  if (node.customName) return node.label;
  if (node.slug?.startsWith("access-catalog.sidebar-") || (node.kind === "PAGE" && node.slug && node.route)) return node.label;
  if (node.kind === "MODULE") return workspaceMenuLabel(node.label);
  if (node.kind === "SUBMODULE") return workspaceSubmenuLabel(node.label);
  if (node.kind === "PAGE") return workspaceForPage(node)?.label ?? node.label;
  const actions: Record<string, string> = { create: "Add", update: "Edit", delete: "Delete", view: "View", manage: "Manage",
    "cost view": "View costs", "qr view": "View QR code", "qr rotate": "Rotate QR code", khqr: "KHQR payment",
    revenue: "View revenue", profit: "View profit", all: "View all shifts", cash: "Cash movements" };
  return actions[node.label] ?? node.label.charAt(0).toUpperCase() + node.label.slice(1);
}

export function workspaceForPage(page: CapabilityNode) {
  if (page.route !== undefined) return workspaces.find(item => item.href === page.route);
  const prefix = (page.permission ?? page.children.find(action => action.permission)?.permission)?.split(".")[0];
  return page.label === "Cashier POS" ? cashierWorkspace :
    workspaces.find(item => item.href !== posRoute && item.permission.split(".")[0] === prefix);
}

export function orderedWorkspaceLinks(session: EmployeeSession, catalog: CapabilityNode[]): WorkspaceLink[] {
  const permitted = getWorkspaceLinks(session);
  const links = new Map(permitted.map(link => [link.href, link]));
  const dashboard = links.get(dashboardRoute);
  links.delete(dashboardRoute);
  const ordered: WorkspaceLink[] = [];
  for (const menu of catalog) {
    const group = workspaceNodeLabel(menu);
    const groupKey = menu.slug ? String(menu.id) : undefined;
    for (const child of menu.children) {
      const submenu = child.kind === "SUBMODULE" ? child : undefined;
      for (const page of submenu ? submenu.children : [child]) {
        if (page.kind !== "PAGE") continue;
        const workspace = workspaceForPage(page);
        if (workspace?.href === dashboardRoute && dashboard) {
          dashboard.icon = page.icon ?? menu.icon;
          dashboard.label = workspaceNodeLabel(page);
          if (page.customName) dashboard.customLabel = true;
        }
        const link = workspace && links.get(workspace.href);
        if (!link) continue;
        ordered.push({ ...link, label: workspaceNodeLabel(page), group, ...(submenu ? { submenu: workspaceNodeLabel(submenu) } : {}),
          ...(groupKey ? { groupKey, ...(submenu ? { submenuKey: String(submenu.id) } : {}) } : {}),
          ...(menu.customName || submenu?.customName || (submenu?.slug && menu.slug && !submenu.slug.startsWith(menu.slug + ".")) || (page.slug && submenu?.slug && !page.slug.startsWith(submenu.slug + ".")) ? { customGroup: true } : {}),
          ...(page.customName ? { customLabel: true } : {}),
          icon: page.icon, groupIcon: menu.icon ?? workspaceMenuDefaultIcon(menu), ...(submenu ? { submenuIcon: submenu.icon } : {}) });
        links.delete(link.href);
      }
    }
  }
  return [...(dashboard ? [dashboard] : []), ...ordered];
}

export function orderedWorkspaceGroups(links: WorkspaceLink[]) {
  const groups = [...new Set(links.map(link => link.groupKey ?? link.group))];
  return links.some(link => link.submenu || link.groupKey) ? groups : [undefined, ...workspaceGroups].filter(group => groups.includes(group));
}
