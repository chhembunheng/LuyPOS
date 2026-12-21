import Link from "next/link";
import { Button } from "@/components/ui/button";
import { money, readable, receiptDate } from "@/features/billing/display";
import { billingApi, invoicePage, invoiceRoute, posRoute } from "@/features/billing/routes";
import { billingRead } from "@/features/billing/server";
import type { InvoicePage } from "@/features/billing/types";
import { requirePermission } from "@/features/identity/session";

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requirePermission("payment.view");
  const value = Number((await searchParams).page);
  const page = Number.isInteger(value) && value > 0 && value <= 1000000 ? value : 1;
  const result = await billingRead<InvoicePage>(`${billingApi.invoices}?page=${page}`);
  return <section className="max-w-6xl space-y-4">
    <header className="flex items-center justify-between gap-4">
      <h1 className="text-3xl font-semibold">Invoices</h1>
      <Button asChild variant="outline"><Link href={posRoute}>Cashier POS</Link></Button>
    </header>
    <div className="overflow-x-auto rounded-xl border bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b bg-slate-50"><tr>{["Invoice", "Table", "Issued", "Total", "Balance", "Status"].map(label =>
          <th key={label} scope="col" className="whitespace-nowrap p-3">{label}</th>)}</tr></thead>
        <tbody>{result.items.map(invoice => <tr key={invoice.id} className="border-b last:border-0">
          <th scope="row" className="whitespace-nowrap p-3"><Link className="underline underline-offset-2" href={invoicePage(invoice.id)}>{invoice.number}</Link></th>
          <td className="p-3">{invoice.tableNumber}</td><td className="p-3">{receiptDate(invoice.createdAt)}</td>
          <td className="p-3">{money(invoice.total, invoice.currency)}</td>
          <td className="p-3">{money(invoice.balance, invoice.currency)}</td>
          <td className="p-3">{readable(invoice.state)}</td>
        </tr>)}</tbody>
      </table>
      {!result.items.length && <p className="p-4">No invoices on this page.</p>}
    </div>
    <nav className="flex gap-2" aria-label="Invoice pages">
      {page > 1 && <Button variant="outline" asChild><Link href={`${invoiceRoute}?page=${page - 1}`}>Previous</Link></Button>}
      {page * 25 < result.total && <Button variant="outline" asChild><Link href={`${invoiceRoute}?page=${page + 1}`}>Next</Link></Button>}
    </nav>
  </section>;
}

