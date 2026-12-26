import { requirePermission } from "@/features/identity/session";
import { ExpensesScreen } from "@/features/finance/expenses-screen";
import { dateQuery, financeRead, type Search } from "@/features/finance/server";
import type { Expense, FinancePage } from "@/features/finance/types";

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const employee = await requirePermission("expense.view");
  const params = await searchParams;
  const query = dateQuery(params, true);
  if (params.includeVoided === "true") query.set("includeVoided", "true");
  return <ExpensesScreen employee={employee} result={await financeRead<FinancePage<Expense>>("expenses", query)} query={query.toString()} />;
}

