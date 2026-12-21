import { StockScreen } from "@/features/inventory/stock-screen";
import { inventoryQuery, readInventory, type SearchParams } from "@/features/inventory/server";
import type { StockPage } from "@/features/inventory/types";
import { requirePermission } from "@/features/identity/session";

export default async function InventoryPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const employee = await requirePermission("inventory.view");
  const query = inventoryQuery(await searchParams, ["lowStock", "includeInactive"]);
  const data = await readInventory<StockPage>("inventory", query);
  return <StockScreen employee={employee} result={data} query={query.toString()} />;
}

