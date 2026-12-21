import { requirePermission } from "@/features/identity/session";
import { ShiftsScreen } from "@/features/finance/shifts-screen";
import { dateQuery, financeRead, type Search } from "@/features/finance/server";
import type { FinancePage, Shift, ShiftRow } from "@/features/finance/types";

export default async function ShiftsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const employee = await requirePermission("shift.view");
  const query = dateQuery(await searchParams, true);
  const [current, history] = await Promise.all([
    financeRead<Shift | null>("shifts/current"),
    financeRead<FinancePage<ShiftRow>>("shifts", query),
  ]);
  return <ShiftsScreen employee={employee} initial={current} history={history} query={query.toString()} />;
}

