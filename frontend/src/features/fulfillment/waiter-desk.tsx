"use client";

import { toast } from "sonner";

import { Message, useMessages } from "@/features/preferences/provider";
import axios from "axios";
import { Bell, Check, ClipboardList, RefreshCw, Utensils } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { can, diningRoutes, orderRoute, type EmployeeSession } from "@/features/identity/access";
import { getApiErrorMessage } from "@/lib/api-error";
import { recordNumber } from "@/lib/record-number";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";
import { serviceLabels, type QueueItem, type RequestEntry } from "./types";

export function WaiterDesk({ employee, initialRequests, initialItems }: {
  employee: EmployeeSession; initialRequests: RequestEntry[]; initialItems: QueueItem[];
}) {
  const t = useMessages();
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
    try { await axios.post(`/api/restaurant/${path}`); toast.success(t("Request updated.")); await refresh(); }
    catch (failure) { setError(getApiErrorMessage(failure, "Could not update this request.")); }
    finally { setBusy(false); }
  }

  const pending = requests.filter(request => request.status === "PENDING").length;
  const accepted = requests.filter(request => request.status === "ACKNOWLEDGED").length;
  return <section className="max-w-7xl space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-semibold"><Message text="Waiter" /></h1>
      <div className="flex gap-2">
        {can(employee, "table.view") && <Button asChild variant="outline"><Link href={diningRoutes.tables.page}><Message text="Tables" /></Link></Button>}
        {can(employee, orderRoute.permission) && <Button asChild variant="outline"><Link href={orderRoute.page}><Message text="Orders" /></Link></Button>}
        <Button variant="outline" type="button" onClick={() => void refresh()}><RefreshCw aria-hidden="true" /><Message text="Refresh" /></Button>
      </div>
    </header>
    {error && <Alert variant="destructive" role="alert">{error}</Alert>}
    <div className={`grid gap-3 sm:grid-cols-2 ${canServe ? "lg:grid-cols-3" : ""}`}>
      {[
        { label: "Pending", count: pending, icon: Bell },
        { label: "Acknowledged", count: accepted, icon: ClipboardList },
        ...(canServe ? [{ label: "Ready to serve", count: items.length, icon: Utensils }] : []),
      ].map(({ label, count, icon: Icon }) => <div key={label} className="flex items-center justify-between rounded-lg border bg-card p-4">
        <div><p className="text-sm font-medium text-muted-foreground"><Message text={label} /></p><p className="mt-1 text-2xl font-bold tabular-nums">{count}</p></div>
        <span className="grid size-10 place-items-center rounded-lg bg-muted text-muted-foreground"><Icon className="size-5" aria-hidden="true" /></span>
      </div>)}
    </div>
    <section className="overflow-hidden rounded-lg border bg-card">
      <header className="flex items-center gap-2 border-b px-4 py-4"><Bell className="size-5 text-muted-foreground" aria-hidden="true" />
        <h2 className="font-semibold"><Message text="Service requests" /></h2><Badge variant="outline">{requests.length}</Badge>
      </header>
      <Table>
        <TableHeader><TableRow>{["#", "Table", "Service request", "Notes", "Status", "Actions"].map(label =>
          <TableHead key={label} scope="col" className={label === "Actions" ? "text-right" : ""}><Message text={label} /></TableHead>)}</TableRow></TableHeader>
        <TableBody>
          {requests.map((request, index) => <TableRow key={request.id}>
            <TableCell className="w-14 tabular-nums">{recordNumber(index)}</TableCell>
            <TableCell className="whitespace-nowrap font-semibold">{request.tableNumber}</TableCell>
            <TableCell className="min-w-36"><span className="font-medium"><Message text={serviceLabels[request.kind] ?? request.kind} /></span>
              <time className="mt-1 block text-xs text-muted-foreground" dateTime={request.createdAt} suppressHydrationWarning>
                {new Date(request.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </time></TableCell>
            <TableCell className="min-w-36 max-w-72 whitespace-normal">{request.note || "—"}</TableCell>
            <TableCell><Badge variant={request.status === "PENDING" ? "warning" : "success"}>
              <Message text={request.status === "PENDING" ? "Pending" : "Acknowledged"} /></Badge>
              {request.acknowledgedBy && <p className="mt-1 text-xs text-muted-foreground">{request.acknowledgedBy}</p>}
            </TableCell>
            <TableCell><div className="flex flex-wrap justify-end gap-2">
              {request.status === "PENDING" && can(employee, "service.acknowledge") &&
                <Button size="sm" disabled={busy} type="button" onClick={() => void action(`service-requests/${request.id}/acknowledge`)}><Message text="Accept request" /></Button>}
              {request.status === "ACKNOWLEDGED" && (employee.role === "OWNER" || request.acknowledgedBy === employee.username) &&
                can(employee, "service.complete") && <Button size="sm" disabled={busy} type="button" onClick={() => void action(`service-requests/${request.id}/complete`)}><Check aria-hidden="true" /><Message text="Complete" /></Button>}
              {can(employee, "service.cancel") && <Button size="sm" disabled={busy} variant="outline" type="button"
                onClick={() => void action(`service-requests/${request.id}/cancel`)}><Message text="Cancel" /></Button>}
            </div></TableCell>
          </TableRow>)}
          {!requests.length && <TableRow><TableCell colSpan={6} className="h-24 text-center text-muted-foreground"><Message text="No open service requests." /></TableCell></TableRow>}
        </TableBody>
      </Table>
    </section>
    {canServe && <section className="overflow-hidden rounded-lg border bg-card">
      <header className="flex items-center gap-2 border-b px-4 py-4"><Utensils className="size-5 text-muted-foreground" aria-hidden="true" />
        <h2 className="font-semibold"><Message text="Ready to serve" /></h2><Badge variant="success">{items.length}</Badge>
      </header>
      <Table>
        <TableHeader><TableRow>{["#", "Table", "Order", "Item", "Quantity", "Notes", "Actions"].map(label =>
          <TableHead key={label} scope="col" className={label === "Actions" ? "text-right" : ""}><Message text={label} /></TableHead>)}</TableRow></TableHeader>
        <TableBody>
          {items.map((item, index) => <TableRow key={item.id}>
            <TableCell className="w-14 tabular-nums">{recordNumber(index)}</TableCell>
            <TableCell className="whitespace-nowrap font-semibold">{item.tableNumber}</TableCell>
            <TableCell className="whitespace-nowrap text-muted-foreground">{item.number}</TableCell>
            <TableCell className="min-w-40"><p className="font-medium">{item.name}</p>
              {item.variant && <p className="text-xs text-muted-foreground">{item.variant}</p>}
              {item.modifiers.length > 0 && <p className="text-xs text-muted-foreground">{item.modifiers.join(" · ")}</p>}
            </TableCell>
            <TableCell className="font-semibold tabular-nums">{item.quantity}</TableCell>
            <TableCell className="max-w-64 whitespace-normal">{item.notes || "—"}</TableCell>
            <TableCell className="text-right"><Button size="sm" type="button" disabled={busy}
              onClick={() => void action(`orders/${item.orderId}/items/${item.id}/serve`)}><Check aria-hidden="true" /><Message text="Mark served" /></Button></TableCell>
          </TableRow>)}
          {!items.length && <TableRow><TableCell colSpan={7} className="h-24 text-center text-muted-foreground"><Message text="No items ready to serve." /></TableCell></TableRow>}
        </TableBody>
      </Table>
    </section>}
  </section>;
}
