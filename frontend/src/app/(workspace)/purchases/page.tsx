import { requirePermission } from "@/features/identity/session";
import { PurchasesScreen } from "@/features/inventory/purchases-screen";
import { inventoryQuery, readInventory, type SearchParams } from "@/features/inventory/server";
import type { Page, PurchaseHeader } from "@/features/inventory/types";

export default async function PurchasesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const employee = await requirePermission("purchase.view");
  const query = inventoryQuery(await searchParams, ["status"]);
  const result = await readInventory<Page<PurchaseHeader>>("purchases", query);
  return <PurchasesScreen employee={employee} result={result} query={query.toString()} />;
}
