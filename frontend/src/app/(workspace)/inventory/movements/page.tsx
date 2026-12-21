import { requirePermission } from "@/features/identity/session";
import { MovementsScreen } from "@/features/inventory/movements-screen";
import { inventoryQuery, readInventory, type SearchParams } from "@/features/inventory/server";
import type { Movement, Page } from "@/features/inventory/types";

export default async function MovementsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const employee = await requirePermission("inventory.view");
  const query = inventoryQuery(await searchParams, ["kind", "productId"]);
  const result = await readInventory<Page<Movement>>("inventory/movements", query);
  return <MovementsScreen employee={employee} result={result} query={query.toString()} />;
}
