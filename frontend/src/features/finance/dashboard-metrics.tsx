"use client";

import axios from "axios";
import { Activity, Banknote, CalendarDays, ChartNoAxesCombined, CreditCard, ReceiptText, ShoppingBag, TrendingUp, Utensils } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { money, tenderNames } from "@/features/billing/display";
import { restaurantApi } from "@/features/billing/routes";
import { Message, useMessages } from "@/features/preferences/provider";
import { displayDate } from "@/lib/dates";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";
import { collectionScale, sevenDayCollections } from "./dashboard-data";
import type { Dashboard, MoneyMetric, Row } from "./types";
import type { LucideIcon } from "lucide-react";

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

  if (!result) return <section role="status" className="space-y-5">
    <p className="text-sm text-muted-foreground"><Message text={error ? "Dashboard metrics are unavailable." : "Loading dashboard metrics…"} /></p>
    {error ? <Button variant="outline" onClick={refresh}><Message text="Refresh" /></Button> : <>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-32 rounded-xl" />)}</div>
      <Skeleton className="h-80 rounded-xl" />
    </>}
  </section>;

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-semibold"><Message text="Today's activity" /></h2>
      <span className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm font-medium text-muted-foreground">
        <CalendarDays className="size-4" aria-hidden="true" /><time dateTime={result.day}>{displayDate(result.day)}</time>
      </span>
    </div>
    {error && <Alert variant="destructive" role="status"><Message text="Dashboard metrics are unavailable." /></Alert>}
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {result.revenue !== null && <Metric label="Net collections today" value={result.revenue} icon={Banknote} tone="success" />}
      <Metric label="Today's orders" value={result.orderCount} icon={ShoppingBag} tone="info" />
      {result.averageOrder !== null ? <Metric label="Average order value" value={result.averageOrder} icon={ReceiptText} tone="accent" /> :
        <Metric label="Pending orders" value={result.pendingOrders} icon={Activity} tone="warning" />}
      {result.netProfit !== null ? <Metric label="Net profit estimate" value={result.netProfit} icon={TrendingUp} tone="success" /> :
        <Metric label="Active tables" value={result.activeTables} icon={Utensils} tone="accent" />}
      {result.revenue === null && <Metric label="Available tables" value={result.availableTables} icon={Utensils} tone="success" />}
    </div>
    <div className={result.salesTrend !== null ? "grid items-stretch gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(19rem,1fr)]" : "grid gap-4"}>
      {result.salesTrend !== null && <CollectionsChart day={result.day} rows={result.salesTrend} />}
      <Operations result={result} />
    </div>
    {(result.bestSellers !== null || result.paymentBreakdown !== null || result.expenses !== null || result.grossProfit !== null) &&
      <div className="grid items-stretch gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {result.bestSellers !== null && <BestSellers rows={result.bestSellers} />}
        {result.paymentBreakdown !== null && <PaymentBreakdown rows={result.paymentBreakdown} />}
        {(result.expenses !== null || result.grossProfit !== null) && <Card className="space-y-4 rounded-xl p-5">
          <h2 className="font-semibold"><Message text="Financial summary" /></h2>
          <dl className="divide-y">
            {([["Operating expenses", result.expenses], ["Gross profit estimate", result.grossProfit], ["Net profit estimate", result.netProfit]] as const)
              .map(([label, amounts]) => amounts !== null && <div key={label} className="flex items-start justify-between gap-3 py-3">
                <dt className="text-sm text-muted-foreground"><Message text={label} /></dt>
                <dd className="text-right text-sm font-semibold tabular-nums"><MetricValue value={amounts} /></dd>
              </div>)}
          </dl>
          {result.missingCostLines !== null && result.missingCostLines > 0 && <p className="rounded-md bg-warning-surface p-3 text-xs text-warning">
            <Message text="{count} invoiced lines have missing costs. Profit estimates are incomplete." values={{ count: result.missingCostLines }} />
          </p>}
        </Card>}
      </div>}
  </div>;
}

const metricTones = {
  success: "bg-success-surface text-success", info: "bg-info-surface text-info", accent: "bg-accent text-accent-foreground", warning: "bg-warning-surface text-warning",
};

function Metric({ label, value, icon: Icon, tone }: { label: string; value: number | MoneyMetric[]; icon: LucideIcon; tone: keyof typeof metricTones }) {
  return <Card className="flex min-h-32 items-start justify-between gap-3 rounded-xl p-5">
    <div className="min-w-0"><h3 className="text-sm font-medium text-muted-foreground"><Message text={label} /></h3>
      <div className="mt-3 space-y-1 text-2xl font-bold tracking-tight break-words tabular-nums"><MetricValue value={value} /></div>
    </div>
    <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${metricTones[tone]}`}><Icon className="size-5" aria-hidden="true" /></span>
  </Card>;
}

function MetricValue({ value }: { value: number | MoneyMetric[] }) {
  if (typeof value === "number") return <>{value.toLocaleString("en")}</>;
  return value.length ? value.map(entry => <span key={entry.currency} className="block">{money(entry.amount, entry.currency)}</span>) : <>0</>;
}

function CollectionsChart({ day, rows }: { day: string; rows: Row[] }) {
  const t = useMessages();
  const currencies = [...new Set(rows.map(row => String(row[1])))].sort();
  const [selection, setSelection] = useState("");
  const currency = currencies.includes(selection) ? selection : currencies[0];
  const series = sevenDayCollections(day, rows, currency ?? "");
  const scale = collectionScale(series.map(point => point.amount));
  const total = series.reduce((sum, point) => sum + point.amount, 0);
  const compact = (value: number) => new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value);
  return <Card className="min-w-0 space-y-5 rounded-xl p-5">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="font-semibold"><Message text="Seven-day collections" /></h2>
        <p className="mt-1 text-xs text-muted-foreground">{displayDate(series[0].date)} – {displayDate(day)}</p></div>
      {currencies.length > 1 && <div className="flex rounded-lg border bg-muted p-1" aria-label={t("Currency")}>
        {currencies.map(code => <Button key={code} size="sm" type="button" variant={code === currency ? "secondary" : "ghost"} aria-pressed={code === currency}
          onClick={() => setSelection(code)} className="h-8">{code}</Button>)}
      </div>}
    </header>
    <div className="flex items-center gap-2 text-2xl font-bold tabular-nums"><ChartNoAxesCombined className="size-5 text-success" aria-hidden="true" />
      {currency ? money(total, currency) : "0"}</div>
    <div className="overflow-x-auto pb-1">
      <div className="grid min-w-[31rem] grid-cols-[3.25rem_minmax(0,1fr)] gap-2" role="img" aria-label={t("Seven-day collections")}>
        <div aria-hidden="true" className="relative h-52 text-xs tabular-nums text-muted-foreground">
          {scale.ticks.map((tick, index) => <span key={index} className="absolute right-0 -translate-y-1/2" style={{ top: `${scale.position(tick)}%` }}>{currency ? compact(tick) : tick === 0 ? "0" : ""}</span>)}
        </div>
        <div className="relative h-52 border-b border-border">
          {scale.ticks.map((tick, index) => <div key={index} aria-hidden="true" className={`absolute inset-x-0 border-t ${tick === 0 ? "border-muted-foreground/45" : "border-dashed border-border"}`} style={{ top: `${scale.position(tick)}%` }} />)}
          <div className="absolute inset-0 grid grid-cols-7 gap-3 px-2">
            {series.map(point => {
              const start = scale.position(Math.max(0, point.amount));
              const height = Math.abs(scale.position(point.amount) - scale.position(0));
              return <div key={point.date} className="relative flex justify-center" title={`${displayDate(point.date)}: ${currency ? money(point.amount, currency) : 0}`}>
                <div className={`absolute w-3/5 max-w-12 rounded-sm ${point.amount < 0 ? "bg-error" : "bg-brand-accent"}`} style={{ top: `${start}%`, height: `${height}%` }} />
              </div>;
            })}
          </div>
        </div>
        <div />
        <div className="grid grid-cols-7 gap-1 px-2 pt-1 text-center text-[10px] text-muted-foreground sm:text-xs">
          {series.map(point => <div key={point.date} className="min-w-0"><time dateTime={point.date}>{displayDate(point.date)}</time>
            <p className="mt-1 font-medium tabular-nums text-foreground">{compact(point.amount)}</p></div>)}
        </div>
      </div>
    </div>
    {rows.length === 0 && <p className="text-center text-sm text-muted-foreground"><Message text="No collections in this period." /></p>}
  </Card>;
}

function Operations({ result }: { result: Dashboard }) {
  const total = result.activeTables + result.availableTables;
  const active = total ? result.activeTables / total * 100 : 0;
  return <Card className="space-y-5 rounded-xl p-5">
    <h2 className="font-semibold"><Message text="Restaurant operations" /></h2>
    <div className="flex items-center justify-center gap-4 py-1">
      <div className="grid size-32 shrink-0 place-items-center rounded-full" style={{ background: total
        ? `conic-gradient(var(--brand-accent) 0% ${active}%, var(--success-border) ${active}% 100%)` : "var(--muted)" }} aria-hidden="true">
        <div className="grid size-24 place-content-center rounded-full bg-card text-center"><span className="text-2xl font-bold tabular-nums">{total}</span>
          <span className="text-xs text-muted-foreground"><Message text="Tables" /></span></div>
      </div>
      <dl className="space-y-3 text-sm">
        <div className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-brand-accent" /><dt><Message text="Active tables" /></dt><dd className="ml-auto font-semibold">{result.activeTables}</dd></div>
        <div className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-success-border" /><dt><Message text="Available tables" /></dt><dd className="ml-auto font-semibold">{result.availableTables}</dd></div>
      </dl>
    </div>
    <dl className="divide-y border-t">
      <div className="flex items-center justify-between gap-3 py-3"><dt className="text-sm text-muted-foreground"><Message text="Pending orders" /></dt><dd className="font-semibold tabular-nums">{result.pendingOrders}</dd></div>
      {result.lowStock !== null && <div className="flex items-center justify-between gap-3 py-3"><dt className="text-sm text-muted-foreground"><Message text="Low stock products" /></dt><dd className="font-semibold tabular-nums">{result.lowStock}</dd></div>}
    </dl>
  </Card>;
}

function BestSellers({ rows }: { rows: Row[] }) {
  const largest = Math.max(1, ...rows.map(row => Number(row[1])));
  return <Card className="space-y-4 rounded-xl p-5">
    <h2 className="font-semibold"><Message text="Best-selling products" /></h2>
    {rows.length ? <ol className="space-y-4">{rows.map((row, index) => <li key={index} className="space-y-2">
      <div className="flex justify-between gap-2 text-sm"><span className="min-w-0 break-words">{row[0]}</span><strong className="shrink-0 tabular-nums">{row[1]}</strong></div>
      <div className="h-2 rounded-full bg-muted"><div className="h-full rounded-full bg-brand-accent" style={{ width: `${Number(row[1]) / largest * 100}%` }} /></div>
    </li>)}</ol> : <p className="py-6 text-center text-sm text-muted-foreground"><Message text="No sales yet today." /></p>}
  </Card>;
}

function PaymentBreakdown({ rows }: { rows: Row[] }) {
  return <Card className="space-y-4 rounded-xl p-5">
    <h2 className="flex items-center gap-2 font-semibold"><Message text="Payment breakdown" /><CreditCard className="ml-auto size-4 text-muted-foreground" aria-hidden="true" /></h2>
    {rows.length ? <ul className="divide-y">{rows.map(row => <li key={row.slice(0, 2).join("/")} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
      <span className="font-medium"><Message text={tenderNames[String(row[0])] ?? String(row[0])} /></span>
      <span className="text-right"><strong className="block tabular-nums">{money(Number(row[2]), String(row[1]))}</strong>
        {Number(row[3]) > 0 && <span className="text-xs text-muted-foreground"><Message text="Refunds" /> {money(Number(row[3]), String(row[1]))}</span>}</span>
    </li>)}</ul> : <p className="py-6 text-center text-sm text-muted-foreground"><Message text="No payments yet today." /></p>}
  </Card>;
}
