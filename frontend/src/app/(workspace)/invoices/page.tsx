import { InvoicesScreen } from "@/features/billing/invoices-screen";
import { billingApi } from "@/features/billing/routes";
import { billingRead } from "@/features/billing/server";
import type { InvoicePage } from "@/features/billing/types";
import { requirePermission } from "@/features/identity/session";

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const employee = await requirePermission("payment.view");
  const value = Number((await searchParams).page);
  const page = Number.isInteger(value) && value > 0 && value <= 1000000 ? value : 1;
  const result = await billingRead<InvoicePage>(`${billingApi.invoices}?page=${page}`);
  return <InvoicesScreen employee={employee} result={result} />;
}
