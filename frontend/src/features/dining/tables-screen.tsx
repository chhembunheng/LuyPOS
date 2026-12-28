"use client";

import { Message, useMessages } from "@/features/preferences/provider";
import { Armchair, ArrowRightLeft, Ban, Check, ChevronLeft, ChevronRight, CirclePlay, Clock3, DoorClosed, Filter, ListOrdered, MapPin, Merge, Pencil, Plus, QrCode, ReceiptText, RefreshCw, RotateCcw, Settings2, Sparkles, Trash2, UsersRound, X } from "lucide-react";
import { ConfirmActionDialog, type ActionConfirmation } from "@/components/confirm-action-dialog";
import { RowActions } from "@/components/row-actions";
import { FieldSelect, SelectOption } from "@/components/field-select";
import axios from "axios";
import Form from "next/form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSub,
  DropdownMenuSubContent, DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Field } from "@/features/catalog/catalog-fields";
import { can, diningRoutes, orderRoute, type EmployeeSession } from "@/features/identity/access";
import { getApiErrorMessage } from "@/lib/api-error";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";
import { OrderingQrPanel, QrPanel, TableEditor, TargetPanel } from "./table-panels";
import { orderingQrPermissions } from "./routes";
import { groupTablesByArea, summarizeTables } from "./table-board";
import type { AreaOption, DiningPage, DiningTable, QrInfo, SessionResponse, SessionTarget, TableState } from "./types";

const stateStyle = {
  AVAILABLE: { label: "Available", color: "bg-success-surface text-success", border: "border-success-border", icon: Armchair },
  OCCUPIED: { label: "Occupied", color: "bg-info-surface text-info", border: "border-info-border", icon: UsersRound },
  BILL_REQUESTED: { label: "Bill requested", color: "bg-warning-surface text-warning", border: "border-warning-border", icon: ReceiptText },
  CLEANING: { label: "Cleaning", color: "bg-secondary text-secondary-foreground", border: "border-border", icon: Sparkles },
  OUT_OF_SERVICE: { label: "Unavailable", color: "bg-error-surface text-error", border: "border-error-border", icon: Ban },
} as const;
const tablesApi = `/api/restaurant/${diningRoutes.tables.resource}`;
const sessionsApi = "/api/restaurant/table-sessions";
type Panel =
  | { kind: "editor"; table?: DiningTable }
  | { kind: "ordering-qr"; number: string; sessionId: number }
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
  const counts = summarizeTables(result.items);
  const rooms = groupTablesByArea(result.items);
  const pageStart = result.items.length ? (result.page - 1) * result.pageSize + 1 : 0;
  const pageEnd = pageStart ? pageStart + result.items.length - 1 : 0;

  useEffect(() => {
    const started = performance.now();
    const timer = window.setInterval(() => setElapsed({ anchor: initialNow, delta: performance.now() - started }), 15000);
    return () => window.clearInterval(timer);
  }, [initialNow]);

  function show(next: Panel | null) {
    setPanel(next);
    setNotice(null);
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

  function sessionAction(table: DiningTable, kind: "bill" | "close" | "cancel" | "transfer" | "merge") {
    const active = table.session;
    if (!active) return;
    const url = `${sessionsApi}/${active.id}`;
    switch (kind) {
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
      void run(() => axios.post<SessionResponse>(`${sessionsApi}/${panel.sessionId}/transfer`, { tableId: target.tableId }),
        ({ data }) => show({ kind: "ordering-qr", number: target.number, sessionId: data.id }), "Session transferred.");
    else if (panel?.kind === "merge")
      void run(() => axios.post(`${sessionsApi}/${panel.sessionId}/merge`, { targetSessionId: target.sessionId }),
        () => show(null), "Sessions merged.");
  }

  return <section className="max-w-7xl space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-3xl font-semibold"><Message text="Tables" /></h1>
        <p className="mt-1 text-sm text-muted-foreground"><Message text="Manage tables, seating and QR codes." /></p>
      </div>
      <div className="flex gap-2">
        <Button type="button" variant="outline" disabled={busy} onClick={() => router.refresh()}><RefreshCw aria-hidden="true" /><Message text="Refresh" /></Button>
        {can(session, "table.manage") && <Button type="button" disabled={busy || areas.length === 0} onClick={() => show({ kind: "editor" })}><Plus aria-hidden="true" /> <Message text="Add table" /></Button>}
      </div>
    </header>
    {can(session, "table.manage") && areas.length === 0 && <Alert>
      <Message text="A table needs an active dining area." /> {can(session, "area.view") && <Link className="underline" href={diningRoutes.areas.page}><Message text="Dining areas" /></Link>}
    </Alert>}
    <Form action={route.page} className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4" key={query}>
      <div className="min-w-48 flex-1"><Field label="Search"><Input type="search" name="search" maxLength={100} placeholder={t("Table number or name")} defaultValue={filters.get("search") ?? ""} /></Field></div>
      <div className="min-w-40"><Field label="Dining area"><FieldSelect name="areaId" defaultValue={filters.get("areaId") ?? ""}>
        <SelectOption value=""><Message text="All areas" /></SelectOption>{areas.map((area) => <SelectOption key={area.id} value={area.id}>{area.name}</SelectOption>)}
      </FieldSelect></Field></div>
      <div className="min-w-36"><Field label="Active"><FieldSelect name="active" defaultValue={filters.get("active") ?? ""}>
        <SelectOption value=""><Message text="All tables" /></SelectOption><SelectOption value="true"><Message text="Active" /></SelectOption><SelectOption value="false"><Message text="Inactive" /></SelectOption>
      </FieldSelect></Field></div>
      <Button type="submit" variant="outline" className="h-10"><Filter aria-hidden="true" /> <Message text="Apply filters" /></Button>
      {["areaId", "active", "search"].some(key => filters.get(key)) && <Button asChild variant="ghost"><Link href={route.page}><Message text="Clear filters" /></Link></Button>}
    </Form>
    <ConfirmActionDialog confirmation={confirmation} busy={busy}
      error={notice?.error ? notice.text : undefined} onClose={() => setConfirmation(null)} />
    {notice && !confirmation && !panel && <Alert variant={notice.error ? "destructive" : "success"} role={notice.error ? "alert" : "status"}>{notice.text}</Alert>}
    <Dialog open={panel !== null} onOpenChange={open => { if (!open && !busy) show(null); }}>
      {panel && <DialogContent showCloseButton={false} aria-describedby={undefined}
        className="max-h-[90dvh] overflow-y-auto sm:max-w-xl [&>form]:m-0 [&>form]:max-w-none [&>form]:border-0 [&>form]:p-0 [&>section]:m-0 [&>section]:max-w-none [&>section]:border-0 [&>section]:p-0">
        <DialogTitle className="sr-only"><Message text="Table details" /></DialogTitle>
        {notice && <Alert variant={notice.error ? "destructive" : "success"} role={notice.error ? "alert" : "status"}>{notice.text}</Alert>}
        {panel.kind === "editor" && <TableEditor key={panel.table?.id ?? "new"} table={panel.table} areas={areas} busy={busy} save={save} close={() => show(null)} />}
        {panel.kind === "ordering-qr" && <OrderingQrPanel key={panel.sessionId} sessionId={panel.sessionId} tableNumber={panel.number} close={() => show(null)} />}
        {panel.kind === "qr" && <QrPanel key={panel.value.url} info={panel.value} tableId={panel.tableId} close={() => show(null)} />}
        {(panel.kind === "transfer" || panel.kind === "merge") && <TargetPanel key={`${panel.kind}-${panel.sessionId}`}
          kind={panel.kind} source={panel.table.number} targets={panel.targets} busy={busy} close={() => show(null)} submit={selectTarget} />}
      </DialogContent>}
    </Dialog>

    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <h2 className="font-semibold"><Message text="Tables on this page" /> <Badge variant="outline">{result.items.length}</Badge></h2>
        <p className="text-muted-foreground"><Message text="Showing {from}–{to} of {total} tables" values={{ from: pageStart, to: pageEnd, total: result.total }} /></p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {(Object.keys(stateStyle) as TableState[]).map(state => {
          const { label, color, icon: Icon } = stateStyle[state];
          return <div key={state} className="flex min-w-0 items-center justify-between gap-2 rounded-xl border bg-card p-4">
            <div className="min-w-0"><p className="text-xs font-medium text-muted-foreground"><Message text={label} /></p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{counts[state]}</p></div>
            <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${color}`}><Icon className="size-5" aria-hidden="true" /></span>
          </div>;
        })}
      </div>
    </div>

    {rooms.length === 0 && <div className="grid min-h-40 place-content-center justify-items-center gap-2 rounded-xl border border-dashed bg-card p-6 text-center text-muted-foreground">
      <Armchair className="size-8" aria-hidden="true" /><Message text="No matching tables." />
    </div>}
    <div className="space-y-4">
      {rooms.map(room => <section key={room.id} aria-labelledby={`tables-area-${room.id}`} className="overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center gap-2 border-b px-4 py-3.5">
          <MapPin className="size-4 text-muted-foreground" aria-hidden="true" />
          <h2 id={`tables-area-${room.id}`} className="font-semibold">{room.name}</h2>
          <Badge variant="outline">{room.tables.length}</Badge>
        </div>
        <div className="grid gap-3 bg-muted/35 p-3 sm:grid-cols-2 sm:p-4 xl:grid-cols-3 2xl:grid-cols-4">
      {room.tables.map((table) => {
        const current = table.session;
        const style = stateStyle[table.isActive ? table.state : "OUT_OF_SERVICE"];
        const open = current?.status === "OPEN" && Date.parse(current.expiresAt) > now;
        const canOpen = table.state === "AVAILABLE" && can(session, "table.open");
        const canReady = table.state === "CLEANING" && can(session, "table.clean");
        const canOrderingQr = open && current && orderingQrPermissions.some(permission => can(session, permission));
        const canOrders = current && can(session, orderRoute.permission);
        const openTable = () => void run(() => axios.post<SessionResponse>(endpoint(table, "/sessions")),
          ({ data }) => show({ kind: "ordering-qr", number: table.number, sessionId: data.id }));
        const markReady = () => void run(() => axios.post(endpoint(table, "/ready")), undefined, "Table marked ready.");
        const menuQr = () => void run(() => axios.get<QrInfo>(endpoint(table, "/qr")),
          ({ data }) => show({ kind: "qr", tableId: table.id, value: data }));
        return <article key={table.id} className="flex min-w-0 flex-col rounded-xl border bg-card p-3.5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="secondary" className={style.color}><span className="mr-1 size-1.5 rounded-full bg-current" />
              <Message text={!table.isActive ? "Inactive" : table.state === "OUT_OF_SERVICE" ? "Out of service" : style.label} />
            </Badge>
              <RowActions name={`table ${table.number}`} disabled={busy}>
                {canOpen && <DropdownMenuItem onSelect={openTable}><CirclePlay aria-hidden="true" /> <Message text="Open table" /></DropdownMenuItem>}
                {canReady && <DropdownMenuItem onSelect={markReady}><Check aria-hidden="true" /> <Message text="Mark ready" /></DropdownMenuItem>}
                {can(session, "table.qr.view") &&
                  <DropdownMenuItem onSelect={menuQr}><QrCode aria-hidden="true" /> <Message text="Menu QR" /></DropdownMenuItem>}
                {current && can(session, orderRoute.permission) &&
                  <DropdownMenuItem asChild><Link href={`${orderRoute.page}?sessionId=${current.id}`}><ListOrdered aria-hidden="true" /> <Message text="Orders" /></Link></DropdownMenuItem>}
                {open && current && orderingQrPermissions.some(permission => can(session, permission)) &&
                  <DropdownMenuItem onSelect={() => show({ kind: "ordering-qr", number: table.number, sessionId: current.id })}>
                    <QrCode aria-hidden="true" /> <Message text="Show ordering QR" />
                  </DropdownMenuItem>}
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
          <div className="my-3 flex items-center gap-3">
            <div className={`grid min-h-16 min-w-20 max-w-[50%] shrink-0 place-items-center rounded-2xl border px-2 py-1 ${style.border} ${style.color}`}>
              <h3 className={`break-all text-center font-bold tabular-nums ${table.number.length > 8 ? "text-sm" : "text-xl"}`}>{table.number}</h3>
            </div>
            <div className="min-w-0 flex-1">
              {table.displayName !== table.number && <p className="break-words font-semibold leading-snug">{table.displayName}</p>}
              <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Armchair className="size-4" aria-hidden="true" /> {table.seatCapacity} <Message text="seats" />
              </p>
              {current && <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground"><UsersRound className="size-3.5" aria-hidden="true" />
                {current.guestCount} <Message text="guests" /></p>}
            </div>
          </div>
          <div className="min-h-7">
            {current && <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <Clock3 className="size-3.5" aria-hidden="true" /><Message text="Open for" /> {remaining(now - Date.parse(current.openedAt))}
              {Date.parse(current.expiresAt) <= now && <Badge variant="warning"><Message text="Guest access expired" /></Badge>}
            </p>}
          </div>
          <div className="mt-auto flex flex-wrap gap-2 border-t pt-3">
            {canOpen ? <Button type="button" size="sm" className="w-full" disabled={busy} onClick={openTable}><CirclePlay aria-hidden="true" /><Message text="Open table" /></Button> :
              canReady ? <Button type="button" size="sm" className="w-full" disabled={busy} onClick={markReady}><Check aria-hidden="true" /><Message text="Mark ready" /></Button> :
              canOrders ? <Button asChild size="sm" variant="outline" className="flex-1"><Link href={`${orderRoute.page}?sessionId=${current.id}`}><ListOrdered aria-hidden="true" /><Message text="Orders" /></Link></Button> :
              can(session, "table.qr.view") && !canOrderingQr ? <Button type="button" variant="outline" size="sm" className="w-full" disabled={busy} onClick={menuQr}><QrCode aria-hidden="true" /><Message text="Menu QR" /></Button> : null}
            {canOrderingQr && current && <Button type="button" variant="outline" size="sm" className="flex-1" disabled={busy}
              onClick={() => show({ kind: "ordering-qr", number: table.number, sessionId: current.id })}><QrCode aria-hidden="true" /><Message text="Ordering QR" /></Button>}
          </div>
        </article>;
      })}
        </div>
      </section>)}
    </div>
    {(result.page > 1 || result.total > result.page * result.pageSize) && <nav className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-3 text-sm" aria-label={t("Tables pages")}>
      {result.page > 1 ? <Button asChild variant="outline" size="sm"><Link href={pageLink(result.page - 1)}><ChevronLeft aria-hidden="true" /><Message text="Previous" /></Link></Button> : <Button disabled variant="outline" size="sm"><ChevronLeft aria-hidden="true" /><Message text="Previous" /></Button>}
      <span><Message text="Page" /> {result.page}</span>
      {result.total > result.page * result.pageSize ? <Button asChild variant="outline" size="sm"><Link href={pageLink(result.page + 1)}><Message text="Next" /><ChevronRight aria-hidden="true" /></Link></Button> : <Button disabled variant="outline" size="sm"><Message text="Next" /><ChevronRight aria-hidden="true" /></Button>}
    </nav>}
  </section>;
}

function remaining(milliseconds: number) {
  const minutes = Math.max(0, Math.floor(milliseconds / 60000));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
}
