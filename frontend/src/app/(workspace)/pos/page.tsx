import { billingRead } from "@/features/billing/server";
import { CashierPos } from "@/features/billing/cashier-pos";
import { requirePermission } from "@/features/identity/session";
import type { AreaOption, DiningPage, DiningTable } from "@/features/dining/types";

export default async function PosPage() {
  const employee = await requirePermission("table.view");
  const [tables, areas] = await Promise.all([
    billingRead<DiningPage<DiningTable>>("tables?active=true&pageSize=48"),
    billingRead<AreaOption[]>("tables/areas"),
  ]);
  return <CashierPos employee={employee} initial={tables} areas={areas} />;
}

