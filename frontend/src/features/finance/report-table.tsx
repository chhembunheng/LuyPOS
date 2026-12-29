import { money, readable, tenderNames } from "@/features/billing/display";
import { Message } from "@/features/preferences/provider";
import { displayDate } from "@/lib/dates";
import { recordNumber } from "@/lib/record-number";
import { tableClass } from "./finance-controls";
import type { Report } from "./types";

const dateColumns = new Set(["Day", "Business day", "Period starting", "Opened"]);

export function ReportTable({ report }: { report: Report }) {
  const currencyIndex = report.columns.indexOf("Currency") >= 0
    ? report.columns.indexOf("Currency") : report.columns.indexOf("Invoice currency");
  const totalColumns = ["Net collections", "Collected", "Refunded", "Merchandise sales", "Amount", "Net operating profit estimate"]
    .filter(column => report.columns.includes(column));
  const currencies = [...new Set(report.rows.map(row => row[currencyIndex]).filter(
    (currency): currency is string => currency === "USD" || currency === "KHR",
  ))];
  return <section className="min-w-0 space-y-4 rounded-xl border bg-card p-4 shadow-xs sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold"><Message text={report.title} /></h2><span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground"><Message text="Records" /> · {report.rows.length.toLocaleString()}</span></div>
    <p className="text-sm text-muted-foreground">{displayDate(report.from)} – {displayDate(report.to)} · {report.timeZone}</p>
    {report.note && <p className="text-sm text-muted-foreground"><Message text={report.note} /></p>}
    {currencies.length > 0 && totalColumns.length > 0 && <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
      {totalColumns.map(column => <div key={column} className="rounded-lg border bg-muted/30 p-4">
        <p className="text-sm font-medium text-muted-foreground"><Message text={column} /></p>
        {currencies.map(currency => <p key={currency} className="mt-2 text-xl font-semibold tabular-nums">
          {money(report.rows.filter(row => row[currencyIndex] === currency).reduce((total, row) =>
            total + Number(row[report.columns.indexOf(column)] ?? 0), 0), currency)}
        </p>)}
      </div>)}
    </div>}
    <div className="max-w-full overflow-x-auto rounded-lg border">
      <table className={tableClass}>
        <thead className="bg-muted"><tr><th scope="col" className="w-14">#</th>{report.columns.map(column => {
          const amount = /^(Unit cost|Value) \((USD|KHR)\)$/.exec(column);
          return <th key={column} scope="col" className={report.rows.some(row => typeof row[report.columns.indexOf(column)] === "number") ? "text-right" : ""}>{amount
            ? <Message text={`${amount[1]} ({currency})`} values={{ currency: amount[2] }} />
            : <Message text={column} />}</th>;
        })}</tr></thead>
        <tbody className="divide-y">{report.rows.map((row, index) => <tr key={index}><td className="w-14 tabular-nums">{recordNumber(index)}</td>{row.map((cell, position) =>
          <td key={position} className={typeof cell === "number" ? "whitespace-nowrap text-right tabular-nums" : ""}>
            {typeof cell === "string" && dateColumns.has(report.columns[position]) ? displayDate(cell) :
              typeof cell === "string" && report.columns[position] === "Method" ? <Message text={tenderNames[cell] ?? readable(cell)} /> :
              typeof cell === "string" && report.columns[position] === "Category" ? <Message text={readable(cell)} /> : cell ?? "—"}
          </td>,
        )}</tr>)}</tbody>
      </table>
      {!report.rows.length && <p className="p-4"><Message text="No records for this report." /></p>}
    </div>
  </section>;
}
