import { redirect } from "next/navigation";
import { billingRead } from "@/features/billing/server";
import { CashierPos } from "@/features/billing/cashier-pos";
import { canOpenWorkspace, cashierWorkspace } from "@/features/identity/access";
import { requireEmployee } from "@/features/identity/session";
import type { AreaOption, DiningPage, DiningTable } from "@/features/dining/types";

export default async function PosPage() {
  const employee = await requireEmployee();
  if (!canOpenWorkspace(employee, cashierWorkspace)) redirect("/dashboard");
  const [tables, areas] = await Promise.all([
    billingRead<DiningPage<DiningTable>>("tables?active=true&pageSize=48"),
    billingRead<AreaOption[]>("tables/areas"),
  ]);
  return <CashierPos employee={employee} initial={tables} areas={areas} />;
}

