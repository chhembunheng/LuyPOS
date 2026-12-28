import Form from "next/form";
import { ChartNoAxesCombined, Download, Printer, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { restaurantApi } from "@/features/billing/routes";
import { DateFields, FinanceSelect } from "@/features/finance/finance-controls";
import { ReportTable } from "@/features/finance/report-table";
import { financeRoutes, reportOptions } from "@/features/finance/routes";
import { allowedReport, dateQuery, financeRead, rangeTooLong, reportQuery, type Search } from "@/features/finance/server";
import type { Report } from "@/features/finance/types";
import { can } from "@/features/identity/access";
import { requirePermission } from "@/features/identity/session";
import { Message } from "@/features/preferences/provider";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const employee = await requirePermission("report.view");
  const values = await searchParams;
  const options = reportOptions.filter(option => allowedReport(employee, option));
  const chosen = options.find(([code]) => code === values.kind) ?? options[0];
  const query = dateQuery(values);
  const invalidDates = rangeTooLong(query);
  const filters = chosen ? reportQuery(values, chosen[0]) : query;
  const result = chosen && !invalidDates ? await financeRead<Report>("reports", filters) : null;
  const download = result && can(employee, "report.export");

  const groups = [
    ["Sales", ["sales", "products", "categories", "order-value", "employees", "payments", "payment-methods", "refunds"]],
    ["Finance", ["profit", "expenses", "expense-categories", "expense-days", "shifts"]],
    ["Inventory", ["inventory", "low-stock", "movements"]],
    ["Orders", ["cancelled"]],
  ] as const;

  return <section className="w-full min-w-0 space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><ChartNoAxesCombined className="size-6" /></div>
        <div><h1 className="text-3xl font-semibold tracking-tight"><Message text="Reports" /></h1>
          <p className="text-sm text-muted-foreground"><Message text="Analyze sales, expenses, inventory and cash activity." /></p></div>
      </div>
      {download && <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline"><a href={`${restaurantApi("reports/excel")}?${filters}`}><Download className="size-4" /><Message text="Download Excel" /></a></Button>
        <Button asChild variant="outline"><Link href={`${financeRoutes.print}?${filters}`} target="_blank" rel="noopener">
          <Printer className="size-4" /><Message text="Print or save PDF" /></Link></Button>
      </div>}
    </header>
    {chosen ? <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[15rem_minmax(0,1fr)]">
      <nav aria-label="Reports" className="hidden space-y-4 rounded-xl border bg-card p-3 shadow-xs xl:block">
        {groups.map(([label, kinds]) => {
          const items = options.filter(([code]) => (kinds as readonly string[]).includes(code));
          return items.length > 0 && <div key={label} className="space-y-1">
            <h2 className="px-3 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><Message text={label} /></h2>
            {items.map(([code, name]) => {
              const link = new URLSearchParams(query);
              link.set("kind", code);
              return <Link key={code} href={`${financeRoutes.reports}?${link}`} aria-current={code === chosen[0] ? "page" : undefined}
                className={`block rounded-lg px-3 py-2 text-sm transition-colors ${code === chosen[0] ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}><Message text={name} /></Link>;
            })}
          </div>;
        })}
      </nav>
      <div className="min-w-0 space-y-5">
        <Form action={financeRoutes.reports} className="space-y-4 rounded-xl border bg-card p-4 shadow-xs sm:p-5" key={filters.toString()}>
          <h2 className="flex items-center gap-2 font-semibold"><SlidersHorizontal className="size-4 text-muted-foreground" /><Message text="Report filters" /></h2>
          <div className="grid items-end gap-3 sm:grid-cols-2 2xl:grid-cols-[minmax(10rem,1.4fr)_minmax(7rem,0.8fr)_1fr_1fr_auto]">
            <FinanceSelect name="kind" label="Report" defaultValue={chosen[0]} options={options.map(([code, label]) => [code, label] as const)} />
            <FinanceSelect name="group" label="Group sales by" defaultValue={filters.get("group") ?? "day"} options={[["day", "Day"], ["week", "Week"], ["month", "Month"]]} />
            <DateFields query={query} />
            <Button type="submit" className="h-10"><Message text="Run report" /></Button>
          </div>
        </Form>
        {invalidDates && <Alert role="alert" variant="destructive"><Message text="Choose a valid date range of up to 366 days." /></Alert>}
        {result && <ReportTable report={result} />}
      </div>
    </div> : <p><Message text="No report types are assigned to your role." /></p>}
  </section>;
}
