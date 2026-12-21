"use client";

import axios from "axios";
import { useCallback, useEffect, useState } from "react";
import { money, readable } from "@/features/billing/display";
import { restaurantApi } from "@/features/billing/routes";
import { Message } from "@/features/preferences/provider";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";
import { sectionClass } from "./finance-controls";
import type { Dashboard, MoneyMetric } from "./types";

export function DashboardMetrics() {
  const [result, setResult] = useState<Dashboard | null>(null);
  const [error, setError] = useState(false);
  const refresh = useCallback(() => {
    void axios.get<Dashboard>(restaurantApi("dashboard")).then(response => { setResult(response.data); setError(false); })
      .catch(() => setError(true));
  }, []);
  useWorkspaceUpdates("staff", refresh);
  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 30000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  if (!result) return <p className="text-sm text-muted-foreground" role="status"><Message text={error ? "Dashboard metrics are unavailable." : "Loading dashboard metrics…"} /></p>;
  const counts = [["Today's orders", result.orderCount], ["Pending orders", result.pendingOrders], ["Active tables", result.activeTables],
    ["Available tables", result.availableTables], ["Low stock products", result.lowStock]] as const;
  const values = [["Net collections today", result.revenue], ["Operating expenses", result.expenses],
    ["Average order value", result.averageOrder], ["Gross profit estimate", result.grossProfit], ["Net profit estimate", result.netProfit]] as const;
  const trend = result.salesTrend ?? [];
  const currencies = [...new Set(trend.map(row => String(row[1])))];
  return <section className="space-y-3" aria-label="Restaurant metrics">
    <header className="flex flex-wrap justify-between gap-2"><h2 className="text-xl font-semibold"><Message text="Today's activity" /></h2>
      <time className="text-sm text-muted-foreground" dateTime={result.day}>{result.day}</time></header>
    {error && <p className="text-sm text-muted-foreground" role="status"><Message text="Dashboard metrics are unavailable." /></p>}
    <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-5">
      {counts.map(([label, value]) => value !== null && <Metric key={label} label={label} value={value} />)}
      {values.map(([label, value]) => value !== null && <Metric key={label} label={label} value={value} />)}
    </div>
    {result.missingCostLines !== null && result.missingCostLines > 0 && <p className="text-sm text-muted-foreground">
      <Message text="{count} invoiced lines have missing costs. Profit estimates are incomplete." values={{ count: String(result.missingCostLines) }} /></p>}
    <div className="grid gap-3 lg:grid-cols-3">
      {!!trend.length && <section className={sectionClass}>
        <h3 className="font-semibold"><Message text="Seven-day collections" /></h3>
        {currencies.map(currency => {
          const series = trend.filter(row => row[1] === currency);
          const max = Math.max(1, ...series.map(row => Math.abs(Number(row[2]))));
          return <ul key={currency} className="space-y-1" aria-label={currency}>
            {series.map(row => <li className="grid grid-cols-[auto_1fr_auto] items-center gap-2 text-xs" key={String(row[0])}>
              <span>{row[0]}</span><span aria-hidden="true" className="h-2 rounded bg-primary"
                style={{ width: `${Math.abs(Number(row[2])) * 100 / max}%` }} /><span>{money(Number(row[2]), currency)}</span>
            </li>)}
          </ul>;
        })}
      </section>}
      {!!result.bestSellers?.length && <section className={sectionClass}>
        <h3 className="font-semibold"><Message text="Best-selling products" /></h3>
        <ol className="divide-y">{result.bestSellers.map((row, i) => <li key={i} className="flex justify-between gap-2 py-2 text-sm">
          <span>{row[0]}</span><strong>{row[1]}</strong></li>)}</ol>
      </section>}
      {!!result.paymentBreakdown?.length && <section className={sectionClass}>
        <h3 className="font-semibold"><Message text="Payment breakdown" /></h3>
        <ul className="divide-y">{result.paymentBreakdown.map(row => <li key={row.slice(0, 2).join("/")} className="py-2 text-sm">
          <p><Message text={readable(String(row[0]))} /></p>
          <p className="text-muted-foreground">{money(Number(row[2]), String(row[1]))} · <Message text="Refunds" /> {money(Number(row[3]), String(row[1]))}</p>
        </li>)}</ul>
      </section>}
    </div>
  </section>;
}

function Metric({ label, value }: { label: string; value: number | MoneyMetric[] }) {
  return <article className="rounded-xl border bg-card p-3"><h3 className="text-sm text-muted-foreground"><Message text={label} /></h3>
    {typeof value === "number" ? <p className="text-xl font-semibold">{value}</p> :
      value.length ? value.map(entry => <p key={entry.currency} className="text-lg font-semibold">{money(entry.amount, entry.currency)}</p>) :
        <p className="text-xl font-semibold">0</p>}
  </article>;
}

