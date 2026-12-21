"use client";

import axios from "axios";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { can, type EmployeeSession } from "@/features/identity/access";
import { ticketPage } from "@/features/billing/routes";
import { getApiErrorMessage } from "@/lib/api-error";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";
import type { PreparationQueue, QueueItem, QueueName } from "./types";

export function KitchenDisplay({ kind, employee, initial }: {
  kind: QueueName; employee: EmployeeSession; initial: PreparationQueue;
}) {
  const root = useRef<HTMLElement>(null);
  const audio = useRef<AudioContext | null>(null);
  const seen = useRef(new Set(initial.items.map(({ orderId, stationId }) => `${orderId}/${stationId}`)));
  const [queue, setQueue] = useState(initial);
  const [station, setStation] = useState("");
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
    try { await axios.post(`${api}/${path}`); await refresh(); }
    catch (failure) { setError(getApiErrorMessage(failure, "Unable to update the ticket.")); }
    finally { setBusy(false); }
  }

  const now = Date.parse(queue.serverTime) + (elapsed.anchor === queue.serverTime ? elapsed.delta : 0);
  const tickets = new Map<string, QueueItem[]>();
  for (const item of queue.items.filter((line) => !station || String(line.stationId) === station)) {
    const key = `${item.orderId}/${item.stationId}`;
    const items = tickets.get(key) ?? [];
    items.push(item);
    tickets.set(key, items);
  }

  return <section ref={root} className="min-h-full bg-[#f6f5ee] fullscreen:overflow-auto fullscreen:p-6">
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-semibold">{kind === "bar" ? "Bar" : "Kitchen"}</h1>
      <div className="flex flex-wrap gap-2">
        <select aria-label="Preparation station" className="h-11 rounded-md border border-slate-300 bg-white px-3" value={station}
          onChange={(event) => setStation(event.target.value)}>
          <option value="">All assigned stations</option>
          {queue.stations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <Button type="button" variant="outline" aria-pressed={sound} onClick={() => void playSound()}>{sound ? "Mute alerts" : "Enable sound"}</Button>
        <Button type="button" variant="outline" onClick={() => {
          const screen = document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen?.();
          if (screen) void screen.catch(() => setError("Fullscreen is unavailable."));
        }}>Fullscreen</Button>
        <Button type="button" variant="outline" onClick={() => void refresh()}>Refresh</Button>
      </div>
    </header>
    {error && <Alert className="mb-4" variant="destructive" role="alert">{error}</Alert>}
    {!tickets.size && <p className="rounded-lg bg-white p-5">{queue.stations.length ? "No tickets at these stations." : "No active stations are assigned to this account."}</p>}
    <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
      {[...tickets.entries()].map(([key, items]) => {
        const first = items[0];
        const path = `stations/${first.stationId}`;
        const minutes = Math.max(0, Math.floor((now - Date.parse(first.orderedAt)) / 60000));
        const late = items.some((line) => line.status !== "READY" && minutes >= (line.preparationMinutes ?? 15));
        return <article key={key} className={`rounded-lg border bg-white p-4 ${late ? "border-red-400" : "border-slate-200"}`}>
          <header className="flex items-center justify-between gap-3">
            <div><h2 className="text-xl font-semibold">{first.number} · Table {first.tableNumber}</h2>
              <p className="text-sm text-slate-600">{queue.stations.find((value) => value.id === first.stationId)?.name} · Ordered at{" "}
                <time dateTime={first.orderedAt} suppressHydrationWarning>{new Date(first.orderedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>
              </p></div>
            <span className={late ? "font-semibold text-red-700" : "text-sm"}>{minutes} min{late ? " · Delayed" : ""}</span>
          </header>
          <ul className="my-3 divide-y border-y">{items.map((line) => <li key={line.id} className="grid gap-2 py-3">
            <div className="flex items-start justify-between gap-2">
              <p className="text-lg font-semibold">{line.quantity} × {line.name}{line.variant ? ` · ${line.variant}` : ""}</p>
              <span className="rounded bg-slate-100 px-2 py-1 text-xs">{line.status}</span>
            </div>
            {line.nameKh && <p lang="km">{line.nameKh}</p>}
            {line.status === "PREPARING" && line.preparingAt && <p className="text-sm text-slate-600">
              Preparing for {Math.max(0, Math.floor((now - Date.parse(line.preparingAt)) / 60000))} min
            </p>}
            {line.modifiers.length > 0 && <p className="text-sm">{line.modifiers.join(" · ")}</p>}
            {line.notes && <p className="rounded bg-amber-50 p-2 text-sm">{line.notes}</p>}
            <div className="flex flex-wrap gap-2">
              {line.status === "CONFIRMED" && can(employee, `${kind}.prepare`) && <Button disabled={busy} type="button" variant="outline"
                onClick={() => void change(`${path}/items/${line.id}/prepare`)}>Start preparing</Button>}
              {line.status !== "READY" && can(employee, `${kind}.ready`) && <Button disabled={busy} type="button"
                onClick={() => void change(`${path}/items/${line.id}/ready`)}>Mark ready</Button>}
            </div>
          </li>)}</ul>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline"><Link href={ticketPage(first.orderId, first.stationId, kind)} target="_blank" rel="noopener">Print ticket</Link></Button>
            {items.some((line) => line.status !== "READY") && can(employee, `${kind}.ready`) && <Button disabled={busy} type="button"
              variant="secondary" onClick={() => void change(`${path}/orders/${first.orderId}/ready`)}>Mark ticket ready</Button>}
          </div>
        </article>;
      })}
    </div>
  </section>;
}
