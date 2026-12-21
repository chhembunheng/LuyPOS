import { notFound } from "next/navigation";
import { InvoiceWorkspace } from "@/features/billing/invoice-workspace";
import { billingApi } from "@/features/billing/routes";
import { billingRead } from "@/features/billing/server";
import type { Invoice } from "@/features/billing/types";
import { requirePermission } from "@/features/identity/session";

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const employee = await requirePermission("payment.view");
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) notFound();
  const invoice = await billingRead<Invoice>(billingApi.invoice(id));
  return <InvoiceWorkspace employee={employee} initial={invoice} />;
}

