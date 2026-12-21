"use client";

import { Message, useMessages } from "@/features/preferences/provider";
import { Check, Filter, History, X } from "lucide-react";
import { RowActions } from "@/components/row-actions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { FieldSelect, SelectOption } from "@/components/field-select";
import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/features/catalog/catalog-fields";
import { can, orderRoute, type EmployeeSession } from "@/features/identity/access";
import { getApiErrorMessage } from "@/lib/api-error";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";
import { orderStatus } from "./guest-ui";
import { OrderCards } from "./order-cards";
import type { Order, OrderPage } from "./types";

const states = ["PENDING", "CONFIRMED", "PREPARING", "READY", "SERVED", "COMPLETED", "REJECTED", "CANCELLED"];
type Change = { order: Order; action: "Reject" | "Cancel"; itemId?: number };

export function StaffOrders({ result, session, query }: { result: OrderPage; session: EmployeeSession; query: string }) {
  const t = useMessages();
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
      <h1 className="text-3xl font-semibold"><Message text="Orders" /></h1>
      <Button type="button" variant="outline" onClick={() => router.refresh()}><Message text="Refresh" /></Button>
    </header>
    <form className="my-4 flex flex-wrap items-end gap-3 rounded-lg border bg-card p-3" action={orderRoute.page} key={query}>
      {filters.has("sessionId") && <input type="hidden" name="sessionId" value={filters.get("sessionId")!} />}
      <Field label="Table number"><Input name="table" maxLength={32} defaultValue={filters.get("table") ?? ""} /></Field>
      <Field label="Status"><FieldSelect name="status" defaultValue={filters.get("status") ?? ""}>
        <SelectOption value=""><Message text="All statuses" /></SelectOption>{states.map((value) => <SelectOption key={value} value={value}>{orderStatus(value, "en")}</SelectOption>)}
      </FieldSelect></Field>
      <Button type="submit" variant="outline" className="h-10"><Filter aria-hidden="true" /> <Message text="Apply filters" /></Button>
      {(filters.get("table") || filters.get("status")) &&
        <Button asChild variant="ghost"><Link href={filters.has("sessionId") ? `${orderRoute.page}?sessionId=${filters.get("sessionId")}` : orderRoute.page}><Message text="Clear filters" /></Link></Button>}
      {filters.has("sessionId") && <Button asChild variant="ghost"><Link href={orderRoute.page}><Message text="All table sessions" /></Link></Button>}
    </form>
    {notice && <Alert className="mb-4" variant={notice.error ? "destructive" : "success"} role={notice.error ? "alert" : "status"}>{notice.text}</Alert>}
    {history && <section className="mb-4 rounded-lg bg-card p-4">
      <h2 className="font-semibold"><Message text="History ·" /> {history.order.number}</h2>
      <ul className="my-2 grid gap-1 text-sm">{history.items.map((entry, index) => <li key={index}>
        {entry.itemId ? `${history.order.items.find((line) => line.id === entry.itemId)?.name ?? "Item"} · ` : ""}
        {orderStatus(entry.status, "en")}{entry.reason && ` · ${entry.reason}`}{entry.at && ` · ${entry.at.replace("T", " ").slice(0, 16)} UTC`}
      </li>)}</ul>
      <Button type="button" variant="outline" onClick={() => setHistory(undefined)}><Message text="Close history" /></Button>
    </section>}
    {selected && <form key={`${selected.order.id}-${selected.action}-${selected.itemId ?? 0}`}
      className="mb-4 rounded-lg border border-border bg-card p-4" onSubmit={submit}>
      <h2 className="mb-3 font-semibold">{selected.action} {selected.itemId ? "item on" : "order"} {selected.order.number}</h2>
      <Field label="Reason shown to the guest">
        <textarea name="reason" className="rounded-md border border-input p-2" required maxLength={300} disabled={busy} />
      </Field>
      <div className="mt-3 flex gap-2">
        <Button type="submit" disabled={busy}><Message text={selected.action === "Reject" ? "Reject order" : "Confirm cancellation"} /></Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => setSelected(null)}><Message text="Back" /></Button>
      </div>
    </form>}
    <OrderCards orders={result.items} lang="en" lineAction={(order, line) =>
      <RowActions name={line.name} disabled={busy}>
        {line.status === "READY" && can(session, "order.serve") &&
          <DropdownMenuItem onSelect={() => void change(`${order.id}/items/${line.id}/serve`, "Item marked served.")}><Check aria-hidden="true" /> <Message text="Serve" /></DropdownMenuItem>}
        {["PENDING", "CONFIRMED", "PREPARING", "READY"].includes(line.status ?? "") && can(session, "order.cancel") &&
          <DropdownMenuItem variant="destructive" onSelect={() => choose(order, "Cancel", line.id)}><X aria-hidden="true" /> <Message text="Cancel item" /></DropdownMenuItem>}
      </RowActions>} action={(order) => <div className="mt-3 flex justify-end">
        <RowActions name={`order ${order.number}`} disabled={busy}>
          {order.status === "PENDING" && can(session, "order.confirm") &&
            <DropdownMenuItem onSelect={() => void change(`${order.id}/confirm`, `Order ${order.number} confirmed.`)}><Check aria-hidden="true" /> <Message text="Confirm order" /></DropdownMenuItem>}
          {order.status === "PENDING" && can(session, "order.reject") &&
            <DropdownMenuItem variant="destructive" onSelect={() => choose(order, "Reject")}><X aria-hidden="true" /> <Message text="Reject order" /></DropdownMenuItem>}
          {["PENDING", "CONFIRMED", "PREPARING", "READY"].includes(order.status) &&
            !order.items.some((line) => line.status === "SERVED") && can(session, "order.cancel") &&
            <DropdownMenuItem variant="destructive" onSelect={() => choose(order, "Cancel")}><X aria-hidden="true" /> <Message text="Cancel order" /></DropdownMenuItem>}
          <DropdownMenuItem onSelect={() => void showHistory(order)}><History aria-hidden="true" /> <Message text="History" /></DropdownMenuItem>
        </RowActions>
      </div>} />
    {(result.page > 1 || result.total > result.pageSize * result.page) &&
      <nav className="mt-5 flex gap-4 text-sm" aria-label={t("Order pages")}>
        {result.page > 1 && <Link className="underline" href={pageLink(result.page - 1)}><Message text="Previous" /></Link>}
        <span><Message text="Page" /> {result.page}</span>
        {result.total > result.pageSize * result.page && <Link className="underline" href={pageLink(result.page + 1)}><Message text="Next" /></Link>}
      </nav>}
  </section>;
}
