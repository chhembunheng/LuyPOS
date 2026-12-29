import {
  Boxes, ChartNoAxesColumn, Check, ChefHat, ClipboardList, Download, Eye, FileText, Folder, Grid2X2, LayoutDashboard,
  LayoutGrid, ListTree, LockKeyhole, Martini, Package, Pencil, Plus, Printer, Receipt, RefreshCw, Search, Settings2,
  ShieldCheck, ShoppingCart, SlidersHorizontal, Tags, Trash2, Truck, Users, Utensils, Wallet, Warehouse, Zap, type LucideIcon,
} from "lucide-react";
import { invoiceRoute, posRoute, waiterRoute } from "../billing/routes";
import { inventoryRoutes } from "../inventory/routes";
import { financeRoutes } from "../finance/routes";
import { catalogRoutes, dashboardRoute, diningRoutes, orderRoute, workspaceForPage, workspaceMenuDefaultIcon, workspaceMenuLabel, type WorkspaceGroup } from "./access";
import { menuManagementRoute } from "./role-routes";
import type { CapabilityNode } from "./role-types";

export const menuIcons: Record<string, LucideIcon> = {
  "layout-dashboard": LayoutDashboard, "layout-grid": LayoutGrid, folder: Folder, "file-text": FileText,
  "shield-check": ShieldCheck, users: Users, settings: Settings2, "list-tree": ListTree, utensils: Utensils,
  "chef-hat": ChefHat, martini: Martini, grid: Grid2X2, "clipboard-list": ClipboardList, wallet: Wallet,
  receipt: Receipt, package: Package, warehouse: Warehouse, tags: Tags, boxes: Boxes, sliders: SlidersHorizontal,
  truck: Truck, "shopping-cart": ShoppingCart, chart: ChartNoAxesColumn, plus: Plus, pencil: Pencil, trash: Trash2,
  eye: Eye, check: Check, zap: Zap, download: Download, printer: Printer, lock: LockKeyhole, refresh: RefreshCw, search: Search,
};

const groupKeys: Record<WorkspaceGroup, string> = { Service: "utensils", Catalog: "layout-grid", Inventory: "package", Finance: "wallet", Administration: "shield-check" };
const pageKeys: Record<string, string> = {
  [dashboardRoute]: "layout-dashboard", [posRoute]: "wallet", [invoiceRoute]: "receipt", [waiterRoute]: "utensils",
  [orderRoute.page]: "clipboard-list", [diningRoutes.areas.page]: "layout-grid", [diningRoutes.tables.page]: "grid",
  [catalogRoutes.categories.page]: "tags", [catalogRoutes.products.page]: "package", [catalogRoutes.modifiers.page]: "sliders",
  [catalogRoutes.variants.page]: "boxes", [catalogRoutes.stations.page]: "chef-hat", [inventoryRoutes.stock]: "warehouse",
  [inventoryRoutes.suppliers]: "truck", [inventoryRoutes.purchases]: "shopping-cart", [financeRoutes.expenses]: "receipt",
  [financeRoutes.shifts]: "wallet", [financeRoutes.reports]: "chart", "/kitchen": "chef-hat", "/bar": "martini",
  "/employees": "users", "/roles": "shield-check", "/settings": "settings", "/branches": "warehouse", [menuManagementRoute]: "list-tree",
};
const actionKeys: Record<string, string> = { create: "plus", update: "pencil", delete: "trash", view: "eye", export: "download", print: "printer", confirm: "check", approve: "check", manage: "settings", close: "lock" };

export function MenuIcon({ icon, fallback, className }: { icon?: string | null; fallback: string; className?: string }) {
  const key = icon && Object.hasOwn(menuIcons, icon) ? icon : fallback;
  const Icon = menuIcons[key] ?? LayoutGrid;
  return <Icon aria-hidden className={className} />;
}

export function WorkspaceGroupIcon({ group, icon, className }: { group: WorkspaceGroup; icon?: string | null; className?: string }) {
  return <MenuIcon icon={icon} fallback={groupKeys[group] ?? "layout-grid"} className={className} />;
}

export function WorkspaceIcon({ href, icon, className }: { href: string; icon?: string | null; className?: string }) {
  return <MenuIcon icon={icon} fallback={pageKeys[href] ?? "file-text"} className={className} />;
}

export function MenuNodeIcon({ node, className }: { node: CapabilityNode; className?: string }) {
  if (node.kind === "MODULE") {
    const group = workspaceMenuLabel(node.label);
    return <WorkspaceGroupIcon group={group} icon={node.icon ?? workspaceMenuDefaultIcon(node)} className={className} />;
  }
  if (node.kind === "PAGE") return <WorkspaceIcon href={workspaceForPage(node)?.href ?? ""} icon={node.icon} className={className} />;
  const fallback = node.kind === "SUBMODULE" ? "folder" : actionKeys[node.permission?.split(".").at(-1) ?? node.label] ?? "zap";
  return <MenuIcon icon={node.icon} fallback={fallback} className={className} />;
}
