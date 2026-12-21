"use client";

import { Message } from "@/features/preferences/provider";
import axios from "axios";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { can, diningRoutes, orderRoute, type EmployeeSession } from "@/features/identity/access";
import { getApiErrorMessage } from "@/lib/api-error";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";
import { serviceLabels, type QueueItem, type RequestEntry } from "./types";

export function WaiterDesk({ employee, initialRequests, initialItems }: {
  employee: EmployeeSession; initialRequests: RequestEntry[]; initialItems: QueueItem[];
}) {
  const [requests, setRequests] = useState(initialRequests);
  const [items, setItems] = useState(initialItems);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const canServe = can(employee, "order.serve");
  const refresh = useCallback(async () => {
    try {
      const [waiting, ready] = await Promise.all([
        axios.get<RequestEntry[]>("/api/restaurant/service-requests"),
        canServe ? axios.get<QueueItem[]>("/api/restaurant/orders/ready") : undefined,
      ]);
      setRequests(waiting.data);
      if (ready) setItems(ready.data);
      setError("");
    } catch (failure) {
      setError(getApiErrorMessage(failure, "The waiter queue could not be refreshed."));
    }
  }, [canServe]);

  useWorkspaceUpdates("staff", () => void refresh());
  useEffect(() => {
    const timer = window.setInterval(() => void refresh(), 15000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  async function action(path: string) {
    setBusy(true);
    setError("");
    try { await axios.post(`/api/restaurant/${path}`); await refresh(); }
    catch (failure) { setError(getApiErrorMessage(failure, "Could not update this request.")); }
    finally { setBusy(false); }
  }

  return <section className="max-w-6xl">
    <header className="mb-5 flex flex-wrap items-center justify-between gap-2">
      <h1 className="text-3xl font-semibold"><Message text="Waiter" /></h1>
      <div className="flex gap-2">
        {can(employee, "table.view") && <Button asChild variant="outline"><Link href={diningRoutes.tables.page}><Message text="Tables" /></Link></Button>}
        {can(employee, orderRoute.permission) && <Button asChild variant="outline"><Link href={orderRoute.page}><Message text="Orders" /></Link></Button>}
        <Button variant="outline" type="button" onClick={() => void refresh()}><Message text="Refresh" /></Button>
      </div>
    </header>
    {error && <Alert className="mb-3" variant="destructive" role="alert">{error}</Alert>}
    <div className="grid gap-6 lg:grid-cols-2">
      <section>
        <h2 className="mb-3 text-xl font-semibold"><Message text="Service requests" /></h2>
        <div className="grid gap-3">{requests.map((request) => <article key={request.id} className="rounded-lg border border-border bg-card p-4">
          <p className="font-semibold"><Message text="Table" /> {request.tableNumber} · {serviceLabels[request.kind]}</p>
          <p className="text-sm text-muted-foreground">{request.acknowledgedBy ? `Accepted by ${request.acknowledgedBy}` : "Waiting for staff"}</p>
          {request.note && <p className="mt-2 text-sm">{request.note}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {request.status === "PENDING" && can(employee, "service.acknowledge") &&
              <Button disabled={busy} type="button" onClick={() => void action(`service-requests/${request.id}/acknowledge`)}><Message text="Accept request" /></Button>}
            {request.status === "ACKNOWLEDGED" && (employee.role === "OWNER" || request.acknowledgedBy === employee.username) &&
              can(employee, "service.complete") && <Button disabled={busy} type="button" onClick={() => void action(`service-requests/${request.id}/complete`)}><Message text="Complete" /></Button>}
            {can(employee, "service.cancel") && <Button disabled={busy} variant="outline" type="button"
              onClick={() => void action(`service-requests/${request.id}/cancel`)}><Message text="Cancel" /></Button>}
          </div>
        </article>)}
        {requests.length === 0 && <p><Message text="No open service requests." /></p>}</div>
      </section>
      {canServe && <section>
        <h2 className="mb-3 text-xl font-semibold"><Message text="Ready to serve" /></h2>
        <div className="grid gap-3">{items.map((item) => <article key={item.id} className="rounded-lg border border-border bg-card p-4">
          <p className="font-semibold"><Message text="Table" /> {item.tableNumber} · {item.quantity} × {item.name}{item.variant ? ` · ${item.variant}` : ""}</p>
          <p className="text-sm text-muted-foreground"><Message text="Order" /> {item.number}</p>
          {item.modifiers.length > 0 && <p className="text-sm">{item.modifiers.join(" · ")}</p>}
          {item.notes && <p className="mt-1 text-sm">{item.notes}</p>}
          <Button className="mt-3" type="button" disabled={busy}
            onClick={() => void action(`orders/${item.orderId}/items/${item.id}/serve`)}><Message text="Mark served" /></Button>
        </article>)}
        {items.length === 0 && <p><Message text="No items ready to serve." /></p>}</div>
      </section>}
    </div>
  </section>;
}
