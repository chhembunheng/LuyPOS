import {
  Boxes, ChefHat, ClipboardList, Grid2X2, LayoutDashboard, LayoutGrid, Martini, Package,
  Receipt, Settings2, ShieldCheck, ShoppingCart, SlidersHorizontal, Tags, Truck,
  Users, Utensils, Wallet, Warehouse, type LucideIcon,
} from "lucide-react";
import { invoiceRoute, posRoute, waiterRoute } from "../billing/routes";
import { inventoryRoutes } from "../inventory/routes";
import { financeRoutes } from "../finance/routes";
import { catalogRoutes, dashboardRoute, diningRoutes, orderRoute, type WorkspaceGroup } from "./access";

export const workspaceGroupIcons = {
  Service: Utensils,
  Catalog: LayoutGrid,
  Inventory: Package,
  Finance: Wallet,
  Administration: ShieldCheck,
} satisfies Record<WorkspaceGroup, LucideIcon>;

const icons: Record<string, LucideIcon> = {
  [dashboardRoute]: LayoutDashboard,
  [posRoute]: Wallet,
  [invoiceRoute]: Receipt,
  [waiterRoute]: Utensils,
  [orderRoute.page]: ClipboardList,
  [diningRoutes.areas.page]: LayoutGrid,
  [diningRoutes.tables.page]: Grid2X2,
  [catalogRoutes.categories.page]: Tags,
  [catalogRoutes.products.page]: Package,
  [catalogRoutes.modifiers.page]: SlidersHorizontal,
  [catalogRoutes.variants.page]: Boxes,
  [catalogRoutes.stations.page]: ChefHat,
  [inventoryRoutes.stock]: Warehouse,
  [inventoryRoutes.suppliers]: Truck,
  [inventoryRoutes.purchases]: ShoppingCart,
  [financeRoutes.expenses]: Receipt,
  [financeRoutes.shifts]: Wallet,
  [financeRoutes.reports]: ClipboardList,
  "/kitchen": ChefHat,
  "/bar": Martini,
  "/employees": Users,
  "/roles": ShieldCheck,
  "/settings": Settings2,
};

export function WorkspaceIcon({ href, className }: { href: string; className?: string }) {
  const Icon = icons[href] ?? LayoutGrid;
  return <Icon aria-hidden className={className} />;
}
