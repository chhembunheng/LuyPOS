"use client";

import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, selectStyle } from "@/features/catalog/catalog-fields";
import { can, orderRoute, type EmployeeSession } from "@/features/identity/access";
import { getApiErrorMessage } from "@/lib/api-error";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";
import { orderStatus } from "./guest-ui";
import { OrderCards } from "./order-cards";
import type { Order, OrderPage } from "./types";

const states = ["PENDING", "CONFIRMED", "PREPARING", "READY", "SERVED", "COMPLETED", "REJECTED", "CANCELLED"];
type Change = { order: Order; action: "Reject" | "Cancel"; itemId?: number };

export function StaffOrders({ result, session, query }: { result: OrderPage; session: EmployeeSession; query: string }) {
  const filters = new URLSearchParams(query);
  const [selected, setSelected] = useState<Change | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [history, setHistory] = useState<{ order: Order; items: { itemId: number | null; status: string; at: string | null; reason: string | null }[] }>();
  const router = useRouter();
  const api = `/api/restaurant/${orderRoute.resource}`;

  useWorkspaceUpdates("staff", () => router.refresh());
  useEffect(() => {
    const id = window.setInterval(() => router.refresh(), 20000);
    return () => window.clearInterval(id);
  }, [router]);

  function pageLink(page: number) {
    const next = new URLSearchParams(query);
    next.set("page", String(page));
    return `${orderRoute.page}?${next}`;
  }

  async function change(path: string, message: string, body?: object) {
    setBusy(true);
    setNotice(null);
    try {
      await axios.post(`${api}/${path}`, body);
      setNotice({ text: message, error: false });
      setSelected(null);
      router.refresh();
    } catch (failure) {
      setNotice({ text: getApiErrorMessage(failure, "Unable to update the order."), error: true });
    } finally { setBusy(false); }
  }

  function choose(order: Order, action: Change["action"], itemId?: number) {
    setSelected({ order, action, itemId });
    setNotice(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const reason = new FormData(event.currentTarget).get("reason");
    const path = selected.itemId ? `${selected.order.id}/items/${selected.itemId}/cancel` :
      `${selected.order.id}/${selected.action.toLowerCase()}`;
    void change(path, selected.itemId ? "Item cancelled." : `Order ${selected.order.number} updated.`, { reason });
  }

  async function showHistory(order: Order) {
    setNotice(null);
    try {
      const response = await axios.get<{ itemId: number | null; status: string; at: string | null; reason: string | null }[]>(`${api}/${order.id}/history`);
      setHistory({ order, items: response.data });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (failure) {
      setNotice({ text: getApiErrorMessage(failure, "Unable to load order history."), error: true });
    }
  }

  return <section className="max-w-5xl">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-semibold">Orders</h1>
      <Button type="button" variant="outline" onClick={() => router.refresh()}>Refresh</Button>
    </header>
    <form className="my-4 flex flex-wrap items-end gap-3" action={orderRoute.page} key={query}>
      {filters.has("sessionId") && <input type="hidden" name="sessionId" value={filters.get("sessionId")!} />}
      <Field label="Table number"><Input name="table" maxLength={32} defaultValue={filters.get("table") ?? ""} /></Field>
      <Field label="Status"><select className={selectStyle} name="status" defaultValue={filters.get("status") ?? ""}>
        <option value="">All statuses</option>{states.map((value) => <option key={value} value={value}>{orderStatus(value, "en")}</option>)}
      </select></Field>
      <Button type="submit" variant="outline">Filter</Button>
      {filters.has("sessionId") && <Button asChild variant="ghost"><Link href={orderRoute.page}>All table sessions</Link></Button>}
    </form>
    {notice && <Alert className="mb-4" variant={notice.error ? "destructive" : "success"} role={notice.error ? "alert" : "status"}>{notice.text}</Alert>}
    {history && <section className="mb-4 rounded-lg bg-white p-4">
      <h2 className="font-semibold">History · {history.order.number}</h2>
      <ul className="my-2 grid gap-1 text-sm">{history.items.map((entry, index) => <li key={index}>
        {entry.itemId ? `${history.order.items.find((line) => line.id === entry.itemId)?.name ?? "Item"} · ` : ""}
        {orderStatus(entry.status, "en")}{entry.reason && ` · ${entry.reason}`}{entry.at && ` · ${entry.at.replace("T", " ").slice(0, 16)} UTC`}
      </li>)}</ul>
      <Button type="button" variant="outline" onClick={() => setHistory(undefined)}>Close history</Button>
    </section>}
    {selected && <form key={`${selected.order.id}-${selected.action}-${selected.itemId ?? 0}`}
      className="mb-4 rounded-lg border border-slate-200 bg-white p-4" onSubmit={submit}>
      <h2 className="mb-3 font-semibold">{selected.action} {selected.itemId ? "item on" : "order"} {selected.order.number}</h2>
      <Field label="Reason shown to the guest">
        <textarea name="reason" className="rounded-md border border-slate-300 p-2" required maxLength={300} disabled={busy} />
      </Field>
      <div className="mt-3 flex gap-2">
        <Button type="submit" disabled={busy}>{selected.action === "Reject" ? "Reject order" : "Confirm cancellation"}</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => setSelected(null)}>Back</Button>
      </div>
    </form>}
    <OrderCards orders={result.items} lang="en" lineAction={(order, line) => <>
      {line.status === "READY" && can(session, "order.serve") && <Button size="sm" type="button" disabled={busy}
        onClick={() => void change(`${order.id}/items/${line.id}/serve`, "Item marked served.")}>Serve</Button>}
      {["PENDING", "CONFIRMED", "PREPARING", "READY"].includes(line.status ?? "") && can(session, "order.cancel") &&
        <Button size="sm" type="button" variant="ghost" disabled={busy} onClick={() => choose(order, "Cancel", line.id)}>Cancel item</Button>}
    </>} action={(order) => <div className="mt-3 flex flex-wrap gap-2">
      {order.status === "PENDING" && can(session, "order.confirm") && <Button type="button" disabled={busy}
        onClick={() => void change(`${order.id}/confirm`, `Order ${order.number} confirmed.`)}>Confirm order</Button>}
      {order.status === "PENDING" && can(session, "order.reject") && <Button type="button" variant="outline" disabled={busy}
        onClick={() => choose(order, "Reject")}>Reject order</Button>}
      {["PENDING", "CONFIRMED", "PREPARING", "READY"].includes(order.status) &&
        !order.items.some((line) => line.status === "SERVED") && can(session, "order.cancel") &&
        <Button type="button" variant="outline" disabled={busy} onClick={() => choose(order, "Cancel")}>Cancel order</Button>}
      <Button type="button" variant="ghost" disabled={busy} onClick={() => void showHistory(order)}>History</Button>
    </div>} />
    {(result.page > 1 || result.total > result.pageSize * result.page) &&
      <nav className="mt-5 flex gap-4 text-sm" aria-label="Order pages">
        {result.page > 1 && <Link className="underline" href={pageLink(result.page - 1)}>Previous</Link>}
        <span>Page {result.page}</span>
        {result.total > result.pageSize * result.page && <Link className="underline" href={pageLink(result.page + 1)}>Next</Link>}
      </nav>}
  </section>;
}
