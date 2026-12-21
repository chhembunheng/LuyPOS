"use client";

import { Message, useMessages } from "@/features/preferences/provider";
import { ArrowRightLeft, Check, CirclePlay, DoorClosed, Filter, KeyRound, ListOrdered, Merge, Pencil, Plus, QrCode, ReceiptText, RotateCcw, Settings2, Trash2, X } from "lucide-react";
import { ConfirmActionDialog, type ActionConfirmation } from "@/components/confirm-action-dialog";
import { RowActions } from "@/components/row-actions";
import { FieldSelect, SelectOption } from "@/components/field-select";
import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSub,
  DropdownMenuSubContent, DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Field } from "@/features/catalog/catalog-fields";
import { can, diningRoutes, orderRoute, type EmployeeSession } from "@/features/identity/access";
import { getApiErrorMessage } from "@/lib/api-error";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";
import { QrPanel, TableEditor, TargetPanel } from "./table-panels";
import type { AreaOption, DiningPage, DiningTable, IssuedPin, QrInfo, SessionTarget, TableState } from "./types";

const stateStyle: Record<TableState, { label: string; color: string }> = {
  AVAILABLE: { label: "Available", color: "bg-success-surface text-success" },
  OCCUPIED: { label: "Occupied", color: "bg-info-surface text-info" },
  BILL_REQUESTED: { label: "Bill requested", color: "bg-warning-surface text-warning" },
  CLEANING: { label: "Cleaning", color: "bg-info-surface text-info" },
  OUT_OF_SERVICE: { label: "Out of service", color: "bg-secondary text-secondary-foreground" },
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
  const t = useMessages();
  const router = useRouter();
  const [elapsed, setElapsed] = useState({ anchor: initialNow, delta: 0 });
  const now = initialNow + (elapsed.anchor === initialNow ? elapsed.delta : 0);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<ActionConfirmation | null>(null);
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
      setConfirmation(null);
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
        ask({
          title: `${kind === "cancel" ? "Cancel" : "Close"} the session for table ${table.number}?`,
          description: "Guest access to the session will end.",
          label: kind === "cancel" ? "Cancel session" : "Close table",
          confirm: () => void run(() => axios.post(`${url}/close`, { cancelled: kind === "cancel" }), () => show(null), "Table session ended."),
        });
        break;
      case "transfer":
      case "merge":
        void run(() => axios.get<SessionTarget[]>(`${url}/targets`), ({ data }) => show({
          kind, table, sessionId: active.id, targets: data.filter((item) => kind === "merge" ? item.sessionId !== null : item.sessionId === null),
        }));
        break;
    }
  }

  function ask(action: ActionConfirmation) {
    setNotice(null);
    setConfirmation(action);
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
      <h1 className="text-3xl font-semibold"><Message text="Tables" /></h1>
      <div className="flex gap-2">
        <Button type="button" variant="outline" disabled={busy} onClick={() => router.refresh()}><Message text="Refresh" /></Button>
        {can(session, "table.manage") && <Button type="button" disabled={busy || areas.length === 0} onClick={() => show({ kind: "editor" })}><Plus aria-hidden="true" /> <Message text="Add table" /></Button>}
      </div>
    </header>
    {can(session, "table.manage") && areas.length === 0 && <p className="mt-3 text-sm">
      <Message text="A table needs an active dining area." /> {can(session, "area.view") && <Link className="underline" href={diningRoutes.areas.page}><Message text="Dining areas" /></Link>}
    </p>}
    <form action={route.page} className="my-5 flex flex-wrap items-end gap-3 rounded-lg border bg-card p-3" key={query}>
      <Field label="Search"><Input type="search" name="search" maxLength={100} placeholder={t("Table number or name")} defaultValue={filters.get("search") ?? ""} /></Field>
      <Field label="Dining area"><FieldSelect name="areaId" defaultValue={filters.get("areaId") ?? ""}>
        <SelectOption value=""><Message text="All areas" /></SelectOption>{areas.map((area) => <SelectOption key={area.id} value={area.id}>{area.name}</SelectOption>)}
      </FieldSelect></Field>
      <Field label="Active"><FieldSelect name="active" defaultValue={filters.get("active") ?? ""}>
        <SelectOption value=""><Message text="All tables" /></SelectOption><SelectOption value="true"><Message text="Active" /></SelectOption><SelectOption value="false"><Message text="Inactive" /></SelectOption>
      </FieldSelect></Field>
      <Button type="submit" variant="outline" className="h-10"><Filter aria-hidden="true" /> <Message text="Apply filters" /></Button>
      {["areaId", "active", "search"].some(key => filters.get(key)) && <Button asChild variant="ghost"><Link href={route.page}><Message text="Clear filters" /></Link></Button>}
    </form>
    <ConfirmActionDialog confirmation={confirmation} busy={busy}
      error={notice?.error ? notice.text : undefined} onClose={() => setConfirmation(null)} />
    {notice && !confirmation && <Alert className="mb-4" variant={notice.error ? "destructive" : "success"} role={notice.error ? "alert" : "status"}>{notice.text}</Alert>}
    {panel?.kind === "editor" && <TableEditor key={panel.table?.id ?? "new"} table={panel.table} areas={areas} busy={busy} save={save} close={() => show(null)} />}
    {panel?.kind === "pin" && <section className="mb-5 max-w-lg rounded-lg border border-border bg-card p-5">
      <h2 className="text-lg font-semibold"><Message text="Joining PIN for table" /> {panel.number}</h2>
      <p className="mt-2 font-mono text-4xl font-semibold tracking-[0.2em]">{panel.value.pin}</p>
      <p className="my-3 text-sm text-muted-foreground"><Message text="Time left to join" /> {remaining(Date.parse(panel.value.session.pinExpiresAt) - now)}</p>
      <Button type="button" variant="outline" onClick={() => show(null)}><Message text="Hide PIN" /></Button>
    </section>}
    {panel?.kind === "qr" && <QrPanel key={panel.value.url} info={panel.value} tableId={panel.tableId} close={() => show(null)} />}
    {(panel?.kind === "transfer" || panel?.kind === "merge") &&
      <TargetPanel key={`${panel.kind}-${panel.sessionId}`} kind={panel.kind} source={panel.table.number}
        targets={panel.targets} busy={busy} close={() => show(null)} submit={selectTarget} />}

    {result.items.length === 0 && <p className="rounded-lg border border-border bg-card p-5"><Message text="No matching tables." /></p>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {result.items.map((table) => {
        const current = table.session;
        const style = stateStyle[table.state];
        const open = current?.status === "OPEN" && Date.parse(current.expiresAt) > now;
        return <article key={table.id} className="grid content-start gap-3 rounded-lg border border-border bg-card p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-xl font-semibold">{table.number}</h2>
              <p className="text-sm text-muted-foreground">{table.displayName} · {table.areaName}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className={table.isActive ? style.color : undefined}>{table.isActive ? style.label : "Inactive"}</Badge>
              <RowActions name={`table ${table.number}`} disabled={busy}>
                {table.state === "AVAILABLE" && can(session, "table.open") &&
                  <DropdownMenuItem onSelect={() => void run(() => axios.post<IssuedPin>(endpoint(table, "/sessions")),
                    ({ data }) => show({ kind: "pin", number: table.number, value: data }))}><CirclePlay aria-hidden="true" /> <Message text="Open table" /></DropdownMenuItem>}
                {table.state === "CLEANING" && can(session, "table.clean") &&
                  <DropdownMenuItem onSelect={() => void run(() => axios.post(endpoint(table, "/ready")), undefined, "Table marked ready.")}><Check aria-hidden="true" /> <Message text="Mark ready" /></DropdownMenuItem>}
                {can(session, "table.qr.view") &&
                  <DropdownMenuItem onSelect={() => void run(() => axios.get<QrInfo>(endpoint(table, "/qr")),
                    ({ data }) => show({ kind: "qr", tableId: table.id, value: data }))}><QrCode aria-hidden="true" /> <Message text="QR code" /></DropdownMenuItem>}
                {current && can(session, orderRoute.permission) &&
                  <DropdownMenuItem asChild><Link href={`${orderRoute.page}?sessionId=${current.id}`}><ListOrdered aria-hidden="true" /> <Message text="Orders" /></Link></DropdownMenuItem>}
                {open && can(session, "table.pin") &&
                  <DropdownMenuItem onSelect={() => sessionAction(table, "pin")}><KeyRound aria-hidden="true" /> <Message text="New PIN" /></DropdownMenuItem>}
                {open && can(session, "table.bill") &&
                  <DropdownMenuItem onSelect={() => sessionAction(table, "bill")}><ReceiptText aria-hidden="true" /> <Message text="Request bill" /></DropdownMenuItem>}
                {open && can(session, "table.transfer") &&
                  <DropdownMenuItem onSelect={() => sessionAction(table, "transfer")}><ArrowRightLeft aria-hidden="true" /> <Message text="Transfer" /></DropdownMenuItem>}
                {open && can(session, "table.merge") &&
                  <DropdownMenuItem onSelect={() => sessionAction(table, "merge")}><Merge aria-hidden="true" /> <Message text="Merge" /></DropdownMenuItem>}
                {current && can(session, "table.close") &&
                  <DropdownMenuItem onSelect={() => sessionAction(table, "close")}><DoorClosed aria-hidden="true" /> <Message text="Close table" /></DropdownMenuItem>}
                {current && can(session, "table.close") &&
                  <DropdownMenuItem variant="destructive" onSelect={() => sessionAction(table, "cancel")}><X aria-hidden="true" /> <Message text="Cancel session" /></DropdownMenuItem>}
                {can(session, "table.qr.rotate") && <DropdownMenuItem onSelect={() => ask({
                  title: `Replace the QR code for table ${table.number}?`,
                  description: "The current QR code will stop working.",
                  label: "Replace QR code",
                  confirm: () => void run(() => axios.post<QrInfo>(endpoint(table, "/qr/rotate")),
                    ({ data }) => show(can(session, "table.qr.view") ? { kind: "qr", tableId: table.id, value: data } : null), "QR code replaced."),
                })}><RotateCcw aria-hidden="true" /> <Message text="Replace QR code" /></DropdownMenuItem>}
                {can(session, "table.manage") &&
                  <DropdownMenuItem onSelect={() => show({ kind: "editor", table })}><Pencil aria-hidden="true" /> <Message text="Edit" /></DropdownMenuItem>}
                {can(session, "table.manage") && !current && table.isActive && <DropdownMenuSub>
                  <DropdownMenuSubTrigger><Settings2 className="mr-2 size-4" aria-hidden="true" /> <Message text="Change state" /></DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <DropdownMenuRadioGroup value={table.state} onValueChange={state => {
                      void run(() => axios.put(endpoint(table, "/state"), { state }), undefined, "Table state updated.");
                    }}>
                      <DropdownMenuRadioItem value="AVAILABLE"><Message text="Available" /></DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="CLEANING"><Message text="Cleaning" /></DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="OUT_OF_SERVICE"><Message text="Out of service" /></DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>}
                {can(session, "table.manage") && !current && <DropdownMenuItem variant="destructive" onSelect={() => ask({
                  title: `Delete table ${table.number}?`,
                  description: "The table will be removed from its dining area.",
                  label: "Delete table",
                  confirm: () => void run(() => axios.delete(endpoint(table)), () => show(null), "Table deleted."),
                })}><Trash2 aria-hidden="true" /> <Message text="Delete" /></DropdownMenuItem>}
              </RowActions>
            </div>
          </div>
          <p className="text-sm">{table.seatCapacity} <Message text="seats" /></p>
          {current && <p className="text-sm text-muted-foreground">
            {current.guestCount} <Message text="guests · Open for" /> {remaining(now - Date.parse(current.openedAt))}
            {Date.parse(current.expiresAt) <= now ? " · Guest access expired" : ""}
          </p>}
        </article>;
      })}
    </div>
    {(result.page > 1 || result.total > result.page * result.pageSize) && <nav className="mt-4 flex gap-4 text-sm" aria-label={t("Tables pages")}>
      {result.page > 1 && <Link className="underline" href={pageLink(result.page - 1)}><Message text="Previous" /></Link>}
      <span><Message text="Page" /> {result.page}</span>
      {result.total > result.page * result.pageSize && <Link className="underline" href={pageLink(result.page + 1)}><Message text="Next" /></Link>}
    </nav>}
  </section>;
}

function remaining(milliseconds: number) {
  const minutes = Math.max(0, Math.floor(milliseconds / 60000));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
}
