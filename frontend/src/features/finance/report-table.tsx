import { Message } from "@/features/preferences/provider";
import { displayDate } from "@/lib/dates";
import { tableClass } from "./finance-controls";
import type { Report } from "./types";

export function ReportTable({ report }: { report: Report }) {
  return <section className="space-y-3">
    <h2 className="text-xl font-semibold"><Message text={report.title} /></h2>
    <p className="text-sm text-muted-foreground">{displayDate(report.from)} – {displayDate(report.to)} · {report.timeZone}</p>
    {report.note && <p className="text-sm text-muted-foreground"><Message text={report.note} /></p>}
    <div className="overflow-x-auto rounded-lg border">
      <table className={tableClass}>
        <thead className="bg-muted"><tr>{report.columns.map(column => {
          const amount = /^(Unit cost|Value) \((USD|KHR)\)$/.exec(column);
          return <th key={column} scope="col">{amount
            ? <Message text={`${amount[1]} ({currency})`} values={{ currency: amount[2] }} />
            : <Message text={column} />}</th>;
        })}</tr></thead>
        <tbody className="divide-y">{report.rows.map((row, index) => <tr key={index}>{row.map((cell, position) =>
          <td key={position} className={typeof cell === "number" ? "whitespace-nowrap tabular-nums" : ""}>{typeof cell === "string" ? displayDate(cell) : cell ?? "—"}</td>,
        )}</tr>)}</tbody>
      </table>
      {!report.rows.length && <p className="p-4"><Message text="No records for this report." /></p>}
    </div>
  </section>;
}

