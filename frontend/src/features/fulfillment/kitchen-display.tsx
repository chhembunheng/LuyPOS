"use client";

import { Message, useMessages } from "@/features/preferences/provider";
import { toast } from "sonner";
import { FieldSelect, SelectOption } from "@/components/field-select";
import axios from "axios";
import { Check, Clock3, ClipboardList, Maximize, Printer, RefreshCw, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { can, type EmployeeSession } from "@/features/identity/access";
import { ticketPage } from "@/features/billing/routes";
import { getApiErrorMessage } from "@/lib/api-error";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";
import { preparationTickets, type PreparationQueue, type QueueName, type TicketStatus } from "./types";

const ticketStates = [
  { value: "ALL", label: "All", icon: ClipboardList },
  { value: "CONFIRMED", label: "Confirmed", icon: Clock3 },
  { value: "PREPARING", label: "Preparing", icon: ClipboardList },
  { value: "READY", label: "Ready", icon: Check },
] as const;
const statusLabels: Record<TicketStatus, string> = { CONFIRMED: "Confirmed", PREPARING: "Preparing", READY: "Ready" };

export function KitchenDisplay({ kind, employee, initial }: {
  kind: QueueName; employee: EmployeeSession; initial: PreparationQueue;
}) {
  const t = useMessages();
  const root = useRef<HTMLElement>(null);
  const audio = useRef<AudioContext | null>(null);
  const seen = useRef(new Set(initial.items.map(({ orderId, stationId }) => `${orderId}/${stationId}`)));
  const [queue, setQueue] = useState(initial);
  const [station, setStation] = useState("");
  const [status, setStatus] = useState<TicketStatus | "ALL">("ALL");
  const [sound, setSound] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [elapsed, setElapsed] = useState({ anchor: initial.serverTime, delta: 0 });
  const api = `/api/restaurant/preparation/${kind}`;

  const refresh = useCallback(async () => {
    try {
      const { data } = await axios.get<PreparationQueue>(api);
      const next = new Set(data.items.map(({ orderId, stationId }) => `${orderId}/${stationId}`));
      const hasNewTicket = [...next].some((id) => !seen.current.has(id));
      seen.current = next;
      if (hasNewTicket && audio.current?.state === "running") {
        const context = audio.current;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        gain.gain.value = 0.12;
        oscillator.frequency.value = 720;
        oscillator.connect(gain).connect(context.destination);
        oscillator.start();
        oscillator.stop(context.currentTime + 0.19);
      }
      setQueue(data);
      setError("");
    } catch (failure) {
      setError(getApiErrorMessage(failure, "The station queue could not be refreshed."));
    }
  }, [api]);

  useWorkspaceUpdates("staff", () => void refresh());
  useEffect(() => {
    const timer = window.setInterval(() => void refresh(), 15000);
    return () => window.clearInterval(timer);
  }, [refresh]);
  useEffect(() => {
    const anchor = performance.now();
    const timer = window.setInterval(() => setElapsed({ anchor: queue.serverTime, delta: performance.now() - anchor }), 1000);
    return () => window.clearInterval(timer);
  }, [queue.serverTime]);
  useEffect(() => () => { void audio.current?.close(); }, []);

  async function playSound() {
    if (audio.current) {
      await audio.current.close();
      audio.current = null;
      setSound(false);
      return;
    }
    try {
      audio.current = new AudioContext();
      await audio.current.resume();
      setSound(true);
    } catch {
      setError("The browser could not play station alerts.");
    }
  }

  async function change(path: string) {
    setBusy(true);
    setError("");
    try { await axios.post(`${api}/${path}`); toast.success(t("Ticket updated.")); await refresh(); }
    catch (failure) { setError(getApiErrorMessage(failure, "Unable to update the ticket.")); }
    finally { setBusy(false); }
  }

  const now = Date.parse(queue.serverTime) + (elapsed.anchor === queue.serverTime ? elapsed.delta : 0);
  const tickets = preparationTickets(queue.items, station, now);
  const visibleTickets = tickets.filter(ticket => status === "ALL" || ticket.status === status);
  const canPrepare = can(employee, `${kind}.prepare`);
  const canReady = can(employee, `${kind}.ready`);

  return <section ref={root} className="min-h-full space-y-5 bg-background fullscreen:overflow-auto fullscreen:p-6">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-semibold"><Message text={kind === "bar" ? "Bar" : "Kitchen"} /></h1>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" aria-pressed={sound} onClick={() => void playSound()}>{sound ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}<Message text={sound ? "Mute alerts" : "Enable sound"} /></Button>
        <Button type="button" variant="outline" onClick={() => {
          const screen = document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen?.();
          if (screen) void screen.catch(() => setError("Fullscreen is unavailable."));
        }}><Maximize aria-hidden="true" /><Message text="Fullscreen" /></Button>
        <Button type="button" variant="outline" onClick={() => void refresh()}><RefreshCw aria-hidden="true" /><Message text="Refresh" /></Button>
      </div>
    </header>
    {error && <Alert variant="destructive" role="alert">{error}</Alert>}
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {ticketStates.map(({ value, label, icon: Icon }) => <button key={value} type="button" aria-pressed={status === value}
        onClick={() => setStatus(value)} className="flex items-center justify-between gap-2 rounded-lg border bg-card p-4 text-left hover:border-ring focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-ring aria-pressed:bg-accent">
        <span><span className="block text-sm font-medium text-muted-foreground"><Message text={label} /></span>
          <span className="mt-1 block text-2xl font-bold tabular-nums">{tickets.filter(ticket => value === "ALL" || ticket.status === value).length}</span></span>
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"><Icon className="size-5" aria-hidden="true" /></span>
      </button>)}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold"><Message text="Tickets" /></h2>
        <Badge variant="outline">{visibleTickets.length}</Badge>
        {tickets.some(ticket => ticket.late) && <Badge variant="destructive">{tickets.filter(ticket => ticket.late).length} <Message text="Delayed" /></Badge>}
      </div>
      <div className="min-w-52">
        <FieldSelect aria-label={t("Preparation station")} value={station} onValueChange={setStation}>
          <SelectOption value=""><Message text="All assigned stations" /></SelectOption>
          {queue.stations.map(item => <SelectOption key={item.id} value={item.id}>{item.name}</SelectOption>)}
        </FieldSelect>
      </div>
    </div>
    {!visibleTickets.length && <div className="flex min-h-52 flex-col items-center justify-center gap-3 rounded-lg border border-dashed bg-card p-6 text-center text-muted-foreground">
      <ClipboardList className="size-9" aria-hidden="true" />
      <p className="font-medium"><Message text={queue.stations.length ? "No tickets at these stations." : "No active stations are assigned to this account."} /></p>
    </div>}
    <div className="grid items-start gap-4 md:grid-cols-2 2xl:grid-cols-3">
      {visibleTickets.map(({ key, first, lines: items, minutes, status: ticketStatus, late }) => {
        const path = `stations/${first.stationId}`;
        return <article key={key} className={`overflow-hidden rounded-lg border bg-card ${late ? "border-error-border" : "border-border"}`}>
          <header className={`flex items-start justify-between gap-3 border-b p-4 ${late ? "bg-error-surface" : ticketStatus === "READY" ? "bg-success-surface" : "bg-muted/70"}`}>
            <div className="min-w-0"><h3 className="text-xl font-bold"><Message text="Table" /> {first.tableNumber}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{first.number} · {queue.stations.find(value => value.id === first.stationId)?.name}</p>
              <p className="mt-1 text-xs text-muted-foreground"><Message text="Ordered at" />{" "}
                <time dateTime={first.orderedAt} suppressHydrationWarning>{new Date(first.orderedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>
              </p></div>
            <div className="grid shrink-0 justify-items-end gap-2">
              <Badge variant={late ? "destructive" : ticketStatus === "READY" ? "success" : ticketStatus === "PREPARING" ? "warning" : "secondary"}><Message text={late ? "Delayed" : statusLabels[ticketStatus]} /></Badge>
              <span className={`flex items-center gap-1 text-sm tabular-nums ${late ? "font-semibold text-error" : "text-muted-foreground"}`}><Clock3 className="size-4" aria-hidden="true" /> {minutes} <Message text="min" /></span>
            </div>
          </header>
          <ul className="divide-y">{items.map((line) => <li key={line.id} className="space-y-2 p-4">
            <div className="flex items-start gap-3">
              <span className="grid min-w-9 shrink-0 place-items-center rounded-md bg-muted px-2 py-1 font-bold tabular-nums">{line.quantity}×</span>
              <div className="min-w-0 flex-1"><p className="font-semibold">{line.name}</p>
                {line.nameKh && <p className="text-sm text-muted-foreground" lang="km">{line.nameKh}</p>}
                {line.variant && <p className="text-sm text-muted-foreground">{line.variant}</p>}
              </div>
              <Badge variant={line.status === "READY" ? "success" : line.status === "PREPARING" ? "warning" : "secondary"}><Message text={statusLabels[line.status as TicketStatus] ?? line.status} /></Badge>
            </div>
            {line.status === "PREPARING" && line.preparingAt && <p className="text-sm text-muted-foreground">
              <Message text="Preparing for" /> {Math.max(0, Math.floor((now - Date.parse(line.preparingAt)) / 60000))} <Message text="min" />
            </p>}
            {line.modifiers.length > 0 && <p className="text-sm text-muted-foreground">{line.modifiers.join(" · ")}</p>}
            {line.notes && <p className="rounded-md border border-warning-border bg-warning-surface p-2 text-sm text-warning">{line.notes}</p>}
            <div className="flex flex-wrap gap-2">
              {line.status === "CONFIRMED" && canPrepare && <Button disabled={busy} size="sm" type="button" variant="outline"
                onClick={() => void change(`${path}/items/${line.id}/prepare`)}><Message text="Start preparing" /></Button>}
              {line.status !== "READY" && canReady && <Button disabled={busy} size="sm" type="button"
                onClick={() => void change(`${path}/items/${line.id}/ready`)}><Message text="Mark ready" /></Button>}
            </div>
          </li>)}</ul>
          <div className="flex flex-wrap justify-between gap-2 border-t bg-muted/40 p-3">
            <Button asChild variant="outline" size="sm"><Link href={ticketPage(first.orderId, first.stationId, kind)} target="_blank" rel="noopener"><Printer aria-hidden="true" /><Message text="Print ticket" /></Link></Button>
            {ticketStatus !== "READY" && canReady && <Button disabled={busy} type="button" size="sm"
              variant="secondary" onClick={() => void change(`${path}/orders/${first.orderId}/ready`)}><Check aria-hidden="true" /><Message text="Mark ticket ready" /></Button>}
          </div>
        </article>;
      })}
    </div>
  </section>;
}
