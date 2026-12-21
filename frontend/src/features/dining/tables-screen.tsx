"use client";

import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, selectStyle } from "@/features/catalog/catalog-fields";
import { can, diningRoutes, orderRoute, type EmployeeSession } from "@/features/identity/access";
import { getApiErrorMessage } from "@/lib/api-error";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";
import { QrPanel, TableEditor, TargetPanel } from "./table-panels";
import type { AreaOption, DiningPage, DiningTable, IssuedPin, QrInfo, SessionTarget, TableState } from "./types";

const stateStyle: Record<TableState, { label: string; color: string }> = {
  AVAILABLE: { label: "Available", color: "bg-emerald-100 text-emerald-900" },
  OCCUPIED: { label: "Occupied", color: "bg-blue-100 text-blue-900" },
  BILL_REQUESTED: { label: "Bill requested", color: "bg-amber-100 text-amber-950" },
  CLEANING: { label: "Cleaning", color: "bg-violet-100 text-violet-900" },
  OUT_OF_SERVICE: { label: "Out of service", color: "bg-slate-200 text-slate-800" },
};
const tablesApi = `/api/restaurant/${diningRoutes.tables.resource}`;
const sessionsApi = "/api/restaurant/table-sessions";
type Panel =
  | { kind: "editor"; table?: DiningTable }
  | { kind: "pin"; number: string; value: IssuedPin }
  | { kind: "qr"; tableId: number; value: QrInfo }
  | { kind: "transfer" | "merge"; table: DiningTable; sessionId: number; targets: SessionTarget[] };

export function TablesScreen({ session, result, areas, query, initialNow }: {
  session: EmployeeSession; result: DiningPage<DiningTable>; areas: AreaOption[]; query: string; initialNow: number;
}) {
  const router = useRouter();
  const [elapsed, setElapsed] = useState({ anchor: initialNow, delta: 0 });
  const now = initialNow + (elapsed.anchor === initialNow ? elapsed.delta : 0);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const route = diningRoutes.tables;
  useWorkspaceUpdates("staff", () => router.refresh());
  const filters = new URLSearchParams(query);

  useEffect(() => {
    const started = performance.now();
    const timer = window.setInterval(() => setElapsed({ anchor: initialNow, delta: performance.now() - started }), 15000);
    return () => window.clearInterval(timer);
  }, [initialNow]);

  function show(next: Panel | null) {
    setPanel(next);
    if (next) window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function run<T>(operation: () => Promise<T>, success?: (value: T) => void, message?: string) {
    setBusy(true);
    setNotice(null);
    try {
      const value = await operation();
      if (success) success(value);
      if (message) setNotice({ text: message, error: false });
      router.refresh();
    } catch (error) {
      setNotice({ text: getApiErrorMessage(error, "Unable to complete this table action."), error: true });
    } finally {
      setBusy(false);
    }
  }

  function endpoint(table: DiningTable, suffix = "") { return `${tablesApi}/${table.id}${suffix}`; }

  function pageLink(value: number) {
    const target = new URLSearchParams(query);
    target.set("page", String(value));
    return `${route.page}?${target}`;
  }

  function save(form: FormData) {
    if (panel?.kind !== "editor") return;
    const payload = {
      number: form.get("number"), displayName: form.get("displayName"), diningAreaId: Number(form.get("diningAreaId")),
      seatCapacity: Number(form.get("seatCapacity")), isActive: form.has("isActive"),
    };
    const table = panel.table;
    void run(() => table ? axios.put(endpoint(table), payload) : axios.post(tablesApi, payload), () => show(null), "Table saved.");
  }

  function sessionAction(table: DiningTable, kind: "pin" | "bill" | "close" | "cancel" | "transfer" | "merge") {
    const active = table.session;
    if (!active) return;
    const url = `${sessionsApi}/${active.id}`;
    switch (kind) {
      case "pin":
        void run(() => axios.post<IssuedPin>(`${url}/pin`), ({ data }) => show({ kind: "pin", number: table.number, value: data }));
        break;
      case "bill":
        void run(() => axios.post(`${url}/bill`), () => show(null), "Bill requested.");
        break;
      case "close":
      case "cancel":
        if (window.confirm(`${kind === "cancel" ? "Cancel" : "Close"} table ${table.number}? Guest access will end.`))
          void run(() => axios.post(`${url}/close`, { cancelled: kind === "cancel" }), () => show(null), "Table session ended.");
        break;
      case "transfer":
      case "merge":
        void run(() => axios.get<SessionTarget[]>(`${url}/targets`), ({ data }) => show({
          kind, table, sessionId: active.id, targets: data.filter((item) => kind === "merge" ? item.sessionId !== null : item.sessionId === null),
        }));
        break;
    }
  }

  function selectTarget(target: SessionTarget) {
    if (panel?.kind === "transfer")
      void run(() => axios.post<IssuedPin>(`${sessionsApi}/${panel.sessionId}/transfer`, { tableId: target.tableId }),
        ({ data }) => show({ kind: "pin", number: target.number, value: data }), "Session transferred.");
    else if (panel?.kind === "merge")
      void run(() => axios.post(`${sessionsApi}/${panel.sessionId}/merge`, { targetSessionId: target.sessionId }),
        () => show(null), "Sessions merged.");
  }

  return <section className="max-w-7xl">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-semibold">Tables</h1>
      <div className="flex gap-2">
        <Button type="button" variant="outline" disabled={busy} onClick={() => router.refresh()}>Refresh</Button>
        {can(session, "table.manage") && <Button type="button" disabled={busy || areas.length === 0} onClick={() => show({ kind: "editor" })}>Add table</Button>}
      </div>
    </header>
    {can(session, "table.manage") && areas.length === 0 && <p className="mt-3 text-sm">
      A table needs an active dining area. {can(session, "area.view") && <Link className="underline" href={diningRoutes.areas.page}>Dining areas</Link>}
    </p>}
    <form action={route.page} className="my-5 flex flex-wrap items-end gap-3" key={query}>
      <Field label="Search"><Input type="search" name="search" maxLength={100} placeholder="Table number or name" defaultValue={filters.get("search") ?? ""} /></Field>
      <Field label="Dining area"><select name="areaId" className={selectStyle} defaultValue={filters.get("areaId") ?? ""}>
        <option value="">All areas</option>{areas.map((area) => <option key={area.id} value={area.id}>{area.name}</option>)}
      </select></Field>
      <Field label="Active"><select name="active" className={selectStyle} defaultValue={filters.get("active") ?? ""}>
        <option value="">All tables</option><option value="true">Active</option><option value="false">Inactive</option>
      </select></Field>
      <Button type="submit" variant="outline">Filter</Button>
    </form>
    {notice && <Alert className="mb-4" variant={notice.error ? "destructive" : "success"} role={notice.error ? "alert" : "status"}>{notice.text}</Alert>}
    {panel?.kind === "editor" && <TableEditor key={panel.table?.id ?? "new"} table={panel.table} areas={areas} busy={busy} save={save} close={() => show(null)} />}
    {panel?.kind === "pin" && <section className="mb-5 max-w-lg rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-semibold">Joining PIN for table {panel.number}</h2>
      <p className="mt-2 font-mono text-4xl font-semibold tracking-[0.2em]">{panel.value.pin}</p>
      <p className="my-3 text-sm text-slate-600">Time left to join {remaining(Date.parse(panel.value.session.pinExpiresAt) - now)}</p>
      <Button type="button" variant="outline" onClick={() => show(null)}>Hide PIN</Button>
    </section>}
    {panel?.kind === "qr" && <QrPanel key={panel.value.url} info={panel.value} tableId={panel.tableId} close={() => show(null)} />}
    {(panel?.kind === "transfer" || panel?.kind === "merge") &&
      <TargetPanel key={`${panel.kind}-${panel.sessionId}`} kind={panel.kind} source={panel.table.number}
        targets={panel.targets} busy={busy} close={() => show(null)} submit={selectTarget} />}

    {result.items.length === 0 && <p className="rounded-lg border border-slate-200 bg-white p-5">No matching tables.</p>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {result.items.map((table) => {
        const current = table.session;
        const style = stateStyle[table.state];
        const open = current?.status === "OPEN" && Date.parse(current.expiresAt) > now;
        return <article key={table.id} className="grid content-start gap-3 rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-xl font-semibold">{table.number}</h2>
              <p className="text-sm text-slate-600">{table.displayName} · {table.areaName}</p>
            </div>
            <span className={`rounded px-2 py-1 text-xs font-medium ${style.color}`}>{table.isActive ? style.label : "Inactive"}</span>
          </div>
          <p className="text-sm">{table.seatCapacity} seats</p>
          {current && <p className="text-sm text-slate-600">
            {current.guestCount} guests · Open for {remaining(now - Date.parse(current.openedAt))}
            {Date.parse(current.expiresAt) <= now ? " · Guest access expired" : ""}
          </p>}
          <div className="flex flex-wrap gap-2">
            {table.state === "AVAILABLE" && can(session, "table.open") && <Button type="button" disabled={busy}
              onClick={() => void run(() => axios.post<IssuedPin>(endpoint(table, "/sessions")),
                ({ data }) => show({ kind: "pin", number: table.number, value: data }))}>Open table</Button>}
            {table.state === "CLEANING" && can(session, "table.clean") && <Button type="button" disabled={busy}
              onClick={() => void run(() => axios.post(endpoint(table, "/ready")), undefined, "Table marked ready.")}>Mark ready</Button>}
            {can(session, "table.qr.view") && <Button type="button" variant="outline" disabled={busy}
              onClick={() => void run(() => axios.get<QrInfo>(endpoint(table, "/qr")), ({ data }) => show({ kind: "qr", tableId: table.id, value: data }))}>QR code</Button>}
            {current && can(session, "table.close") && <Button variant="outline" disabled={busy} onClick={() => sessionAction(table, "close")}>Close table</Button>}
            {current && can(session, orderRoute.permission) && <Button asChild variant="outline"><Link href={`${orderRoute.page}?sessionId=${current.id}`}>Orders</Link></Button>}
          </div>
          <details>
            <summary className="cursor-pointer py-1 text-sm font-medium">Table actions</summary>
            <div className="mt-2 flex flex-wrap items-end gap-2">
              {open && can(session, "table.pin") && <Button size="sm" variant="ghost" disabled={busy} onClick={() => sessionAction(table, "pin")}>New PIN</Button>}
              {open && can(session, "table.bill") && <Button size="sm" variant="ghost" disabled={busy} onClick={() => sessionAction(table, "bill")}>Request bill</Button>}
              {open && can(session, "table.transfer") && <Button size="sm" variant="ghost" disabled={busy} onClick={() => sessionAction(table, "transfer")}>Transfer</Button>}
              {open && can(session, "table.merge") && <Button size="sm" variant="ghost" disabled={busy} onClick={() => sessionAction(table, "merge")}>Merge</Button>}
              {current && can(session, "table.close") && <Button size="sm" variant="ghost" disabled={busy} onClick={() => sessionAction(table, "cancel")}>Cancel session</Button>}
              {can(session, "table.qr.rotate") && <Button size="sm" variant="ghost" disabled={busy} onClick={() => {
                if (!window.confirm(`Replace the QR code for ${table.number}?`)) return;
                void run(() => axios.post<QrInfo>(endpoint(table, "/qr/rotate")),
                  ({ data }) => show(can(session, "table.qr.view") ? { kind: "qr", tableId: table.id, value: data } : null),
                  "QR code replaced.");
              }}>Replace QR</Button>}
              {can(session, "table.manage") && <>
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => show({ kind: "editor", table })}>Edit</Button>
                {!current && <Button size="sm" variant="ghost" disabled={busy} onClick={() => {
                  if (window.confirm(`Delete table ${table.number}?`))
                    void run(() => axios.delete(endpoint(table)), () => show(null), "Table deleted.");
                }}>Delete</Button>}
                {!current && table.isActive && <Field label="Change state"><select className={selectStyle} value={table.state} disabled={busy}
                  onChange={(event) => {
                    const state = event.target.value;
                    void run(() => axios.put(endpoint(table, "/state"), { state }), undefined, "Table state updated.");
                  }}>
                  <option value="AVAILABLE">Available</option><option value="CLEANING">Cleaning</option><option value="OUT_OF_SERVICE">Out of service</option>
                </select></Field>}
              </>}
            </div>
          </details>
        </article>;
      })}
    </div>
    {(result.page > 1 || result.total > result.page * result.pageSize) && <nav className="mt-4 flex gap-4 text-sm" aria-label="Tables pages">
      {result.page > 1 && <Link className="underline" href={pageLink(result.page - 1)}>Previous</Link>}
      <span>Page {result.page}</span>
      {result.total > result.page * result.pageSize && <Link className="underline" href={pageLink(result.page + 1)}>Next</Link>}
    </nav>}
  </section>;
}

function remaining(milliseconds: number) {
  const minutes = Math.max(0, Math.floor(milliseconds / 60000));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
}
