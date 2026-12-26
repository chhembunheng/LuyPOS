import { notFound } from "next/navigation";
import { PrintReport } from "@/features/finance/print-report";
import { ReportTable } from "@/features/finance/report-table";
import { reportOptions } from "@/features/finance/routes";
import { allowedReport, financeRead, rangeTooLong, reportQuery, type Search } from "@/features/finance/server";
import type { Report } from "@/features/finance/types";
import { can } from "@/features/identity/access";
import { requirePermission } from "@/features/identity/session";

export default async function ReportPrintPage({ searchParams }: { searchParams: Promise<Search> }) {
  const employee = await requirePermission("report.export");
  if (!can(employee, "report.view")) notFound();
  const values = await searchParams;
  const selected = reportOptions.find(option => option[0] === values.kind && allowedReport(employee, option));
  if (!selected) notFound();
  const query = reportQuery(values, selected[0]);
  if (rangeTooLong(query)) notFound();
  return <main className="report-print space-y-4 p-5"><PrintReport /><ReportTable report={await financeRead<Report>("reports", query)} /></main>;
}

