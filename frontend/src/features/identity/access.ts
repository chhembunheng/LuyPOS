import { invoiceRoute, posRoute, waiterRoute } from "../billing/routes.ts";
import { inventoryRoutes } from "../inventory/routes.ts";
import { financeRoutes } from "../finance/routes.ts";

export type EmployeeSession = {
  id: number;
  username: string;
  role: string;
  permissions: string[];
};

export const catalogRoutes = {
  categories: { page: "/categories", resource: "categories", permission: "category", label: "Categories" },
  products: { page: "/products", resource: "products", permission: "product", label: "Products" },
  modifiers: { page: "/modifiers", resource: "modifiers", permission: "modifier", label: "Modifiers" },
  variants: { page: "/variants", resource: "variants", permission: "variant", label: "Variants" },
  stations: { page: "/stations", resource: "stations", permission: "station", label: "Preparation stations" },
} as const;

export const diningRoutes = {
  areas: { page: "/dining-areas", resource: "dining-areas", permission: "area", label: "Dining areas" },
  tables: { page: "/tables", resource: "tables", permission: "table", label: "Tables" },
} as const;
export const orderRoute = { page: "/orders", resource: "orders", permission: "order.view" } as const;

export const cashierWorkspace = { href: posRoute, label: "Cashier POS", permission: "table.view", group: "Service",
  anyOf: ["order.create", "order.update", "payment.view"] } as const;

export const workspaceGroups = ["Service", "Catalog", "Inventory", "Finance", "Administration"] as const;
export type WorkspaceGroup = (typeof workspaceGroups)[number];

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
];

export function can(session: EmployeeSession, permission: string) {
  const requiresActiveGrant = permission.startsWith("supplier.") || permission.startsWith("purchase.") ||
    permission.startsWith("shift.") || permission === "payment.khqr" || permission === "report.export";
  return session.permissions.includes(permission) || (session.role === "OWNER" && !requiresActiveGrant);
}

export function canOpenWorkspace(session: EmployeeSession, workspace: Workspace) {
  return can(session, workspace.permission) && (!workspace.anyOf || workspace.anyOf.some(permission => can(session, permission)));
}

export type WorkspaceLink = Pick<Workspace, "href" | "label" | "group">;

export function getWorkspaceLinks(session: EmployeeSession): WorkspaceLink[] {
  return workspaces.filter(workspace => canOpenWorkspace(session, workspace)).map(({ href, label, group }) => ({ href, label, group }));
}

export function getDashboardNavigation(session: EmployeeSession) {
  const pages = getWorkspaceLinks(session).filter(page => page.group);
  const featured = [posRoute, diningRoutes.tables.page, orderRoute.page]
    .map(href => pages.find(page => page.href === href))
    .find(page => page !== undefined) ?? pages.at(0);
  const shortcuts = [diningRoutes.tables.page, orderRoute.page, waiterRoute, invoiceRoute]
    .flatMap(href => pages.filter(page => page.href === href && page !== featured))
    .slice(0, 3);

  return {
    featured,
    shortcuts,
    groups: workspaceGroups.flatMap(group => {
      const links = pages.filter(page => page.group === group && page !== featured && !shortcuts.includes(page));
      return links.length ? [{ group, links }] : [];
    }),
  };
}

export function activeWorkspace(links: WorkspaceLink[], pathname: string) {
  return links.reduce<WorkspaceLink | undefined>((active, link) => {
    const matches = pathname === link.href || pathname.startsWith(link.href + "/");
    return matches && (!active || link.href.length > active.href.length) ? link : active;
  }, undefined);
}
