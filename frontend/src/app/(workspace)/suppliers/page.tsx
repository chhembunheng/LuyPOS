import { requirePermission } from "@/features/identity/session";
import { inventoryQuery, readInventory, type SearchParams } from "@/features/inventory/server";
import { SuppliersScreen } from "@/features/inventory/suppliers-screen";
import type { Page, Supplier } from "@/features/inventory/types";

export default async function SuppliersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const employee = await requirePermission("supplier.view");
  const query = inventoryQuery(await searchParams, ["includeInactive"]);
  const data = await readInventory<Page<Supplier>>("suppliers", query);
  return <SuppliersScreen employee={employee} result={data} query={query.toString()} />;
}

