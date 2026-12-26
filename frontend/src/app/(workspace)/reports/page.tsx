import Form from "next/form";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { restaurantApi } from "@/features/billing/routes";
import { DateFields, fieldClass } from "@/features/finance/finance-controls";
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

  return <main className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-semibold"><Message text="Reports" /></h1>
      {download && <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline"><a href={`${restaurantApi("reports/excel")}?${filters}`}><Message text="Download Excel" /></a></Button>
        <Button asChild variant="outline"><Link href={`${financeRoutes.print}?${filters}`} target="_blank" rel="noopener">
          <Message text="Print or save PDF" /></Link></Button>
      </div>}
    </header>
    {chosen ? <Form action={financeRoutes.reports} className="flex flex-wrap items-end gap-2" key={filters.toString()}>
      <label className="grid gap-1 text-sm"><Message text="Report" /><select name="kind" className={fieldClass} defaultValue={chosen[0]}>
        {options.map(([code, label]) => <option key={code} value={code}><Message text={label} /></option>)}</select></label>
      <label className="grid gap-1 text-sm"><Message text="Group sales by" /><select name="group" defaultValue={filters.get("group") ?? "day"} className={fieldClass}>
        <option value="day"><Message text="Day" /></option><option value="week"><Message text="Week" /></option>
        <option value="month"><Message text="Month" /></option></select></label>
      <DateFields query={query} />
      <Button type="submit"><Message text="Run report" /></Button>
    </Form> : <p><Message text="No report types are assigned to your role." /></p>}
    {invalidDates && <Alert role="alert" variant="destructive"><Message text="Choose a valid date range of up to 366 days." /></Alert>}
    {result && <ReportTable report={result} />}
  </main>;
}

