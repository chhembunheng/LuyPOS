import { invoiceRoute, posRoute, waiterRoute } from "../billing/routes.ts";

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

export const workspaces = [
  { href: "/dashboard", label: "Dashboard", permission: "dashboard.view" },
  { href: "/employees", label: "Employees", permission: "staff.view" },
  { href: "/roles", label: "Roles and permissions", permission: "role.manage" },
  ...Object.values(catalogRoutes).map(({ page, label, permission }) => ({ href: page, label, permission: `${permission}.view` })),
  ...Object.values(diningRoutes).map(({ page, label, permission }) => ({ href: page, label, permission: `${permission}.view` })),
  { href: orderRoute.page, label: "Orders", permission: orderRoute.permission },
  { href: posRoute, label: "Cashier POS", permission: "table.view" },
  { href: invoiceRoute, label: "Invoices", permission: "payment.view" },
  { href: "/kitchen", label: "Kitchen", permission: "kitchen.view" },
  { href: "/bar", label: "Bar", permission: "bar.view" },
  { href: waiterRoute, label: "Waiter", permission: "service.view" },
  { href: "/settings", label: "Restaurant settings", permission: "setting.manage" },
];

export function can(session: EmployeeSession, permission: string) {
  return session.role === "OWNER" || session.permissions.includes(permission);
}
