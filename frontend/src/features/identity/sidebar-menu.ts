import { catalogRoutes, dashboardRoute, diningRoutes, orderRoute, type WorkspaceLink } from "./access.ts";
import { invoiceRoute, posRoute, waiterRoute } from "../billing/routes.ts";
import { inventoryRoutes } from "../inventory/routes.ts";
import { financeRoutes } from "../finance/routes.ts";
import { menuManagementRoute } from "./role-routes.ts";

const menu = [
  { label: "Home", pages: [[dashboardRoute, "Home"]] },
  { label: "Sales", icon: "receipt", pages: [[posRoute, "POS"], [orderRoute.page, "Orders"], [invoiceRoute, "Invoices"]] },
  { label: "Restaurant", icon: "utensils", pages: [[waiterRoute, "Waiter"], ["/kitchen", "Kitchen"], ["/bar", "Bar"]] },
  { label: "Food & Drinks", icon: "layout-grid", pages: [[catalogRoutes.products.page, "Products"], [catalogRoutes.categories.page, "Categories"], [catalogRoutes.variants.page, "Sizes & Options"], [catalogRoutes.modifiers.page, "Add-ons"]] },
  { label: "Stock", pages: [[inventoryRoutes.stock, "Stock"]] },
  { label: "Buying", icon: "shopping-cart", pages: [[inventoryRoutes.suppliers, "Suppliers"], [inventoryRoutes.purchases, "Purchases"]] },
  { label: "Money", icon: "wallet", pages: [[financeRoutes.expenses, "Expenses"], [financeRoutes.shifts, "Cashier Shifts"]] },
  { label: "Reports", pages: [[financeRoutes.reports, "Reports"]] },
  { label: "Tables", icon: "grid", pages: [[diningRoutes.areas.page, "Dining Areas"], [diningRoutes.tables.page, "Tables"]] },
  { label: "Staff", icon: "users", pages: [["/employees", "Employees"], ["/roles", "Roles & Permissions"]] },
  { label: "Settings", icon: "settings", pages: [["/settings", "Restaurant"], ["/branches", "Branches"], [catalogRoutes.stations.page, "Kitchen Stations"], [menuManagementRoute, "Manage Menus"]] },
];

export function simpleSidebarLinks(links: WorkspaceLink[]): WorkspaceLink[] {
  const defaults = new Map(links.filter(link => !link.customGroup).map(link => [link.href, link]));
  const result = menu.flatMap(group => group.pages.flatMap(([href, label]) => {
    const link = defaults.get(href);
    if (!link) return [];
    defaults.delete(href);
    return [{ ...link, label: link.customLabel ? link.label : label, group: group.label === "Home" ? undefined : group.label,
      groupKey: group.label === "Home" ? undefined : `sidebar-${group.label.toLowerCase().replaceAll(/[^a-z]+/g, "-")}`, groupIcon: group.icon, submenu: undefined, submenuKey: undefined }];
  }));
  return [...result, ...links.filter(link => link.customGroup || defaults.has(link.href))];
}

export function sidebarFavorites(links: WorkspaceLink[], saved: readonly string[]) {
  return [...new Set(saved)].flatMap(href => {
    const link = links.find(page => page.href === href);
    return link ? [link] : [];
  });
}
