"use client";

import { QuickReason, cancellationReasons } from "@/components/quick-reason";

import { PageHeader } from "@/components/page-header";
import { displayDateTime } from "@/lib/dates";

import { Message, useMessages, usePreferences } from "@/features/preferences/provider";
import { Check, ChevronDown, ClipboardList, Filter, History, RefreshCw, X } from "lucide-react";
import { RowActions } from "@/components/row-actions";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { FieldSelect, SelectOption } from "@/components/field-select";
import axios from "axios";
import Form from "next/form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/features/catalog/catalog-fields";
import { can, orderRoute, type EmployeeSession } from "@/features/identity/access";
import { getApiErrorMessage } from "@/lib/api-error";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";
import { formatMoney, localized, orderStatus, Totals } from "./guest-ui";
import type { Order, OrderPage } from "./types";

const states = ["PENDING", "CONFIRMED", "PREPARING", "READY", "SERVED", "COMPLETED", "REJECTED", "CANCELLED"];
const cancellable = ["PENDING", "CONFIRMED", "PREPARING", "READY"];
const statusVariants: Record<string, BadgeProps["variant"]> = {
  PENDING: "warning", READY: "success", REJECTED: "destructive", CANCELLED: "destructive",
};
const columns = "grid items-center gap-x-4 @min-[54rem]:grid-cols-[minmax(8rem,1fr)_minmax(8rem,1.35fr)_minmax(6rem,.85fr)_minmax(4rem,.55fr)_minmax(14rem,auto)]";
type Change = { order: Order; action: "Reject" | "Cancel"; itemId?: number };

export function StaffOrders({ result, session, query }: { result: OrderPage; session: EmployeeSession; query: string }) {
  const t = useMessages();
  const { locale } = usePreferences();
  const filters = new URLSearchParams(query);
  const sessionId = filters.get("sessionId");
  const filtered = filters.has("search") || filters.has("table") || filters.has("status");
  const resetLink = sessionId ? `${orderRoute.page}?${new URLSearchParams({ sessionId })}` : orderRoute.page;
  const [selected, setSelected] = useState<Change | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [history, setHistory] = useState<{ order: Order; items: { itemId: number | null; status: string; at: string | null; reason: string | null }[] }>();
  const router = useRouter();
  const api = `/api/restaurant/${orderRoute.resource}`;
  const canCancel = can(session, "order.cancel");
  const canConfirm = can(session, "order.confirm");
  const canReject = can(session, "order.reject");
  const canServe = can(session, "order.serve");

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
    if (busy) return;
    setBusy(true);
    setFormError("");
    try {
      await axios.post(`${api}/${path}`, body);
      toast.success(message);
      setSelected(null);
      router.refresh();
    } catch (failure) {
      const error = getApiErrorMessage(failure, t("Unable to update the order."));
      if (body) setFormError(error);
      else toast.error(error);
    } finally { setBusy(false); }
  }

  function choose(order: Order, action: Change["action"], itemId?: number) {
    setSelected({ order, action, itemId });
    setFormError("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    if (!reason) {
      setFormError(t("Enter a reason."));
      return;
    }
    const path = selected.itemId ? `${selected.order.id}/items/${selected.itemId}/cancel` :
      `${selected.order.id}/${selected.action.toLowerCase()}`;
    void change(path, selected.itemId ? t("Item cancelled.") : t("Order {number} updated.", { number: selected.order.number }), { reason });
  }

  async function showHistory(order: Order) {
    try {
      const response = await axios.get<{ itemId: number | null; status: string; at: string | null; reason: string | null }[]>(`${api}/${order.id}/history`);
      setHistory({ order, items: response.data });
    } catch (failure) {
      toast.error(getApiErrorMessage(failure, t("Unable to load order history.")));
    }
  }

  return <section className="@container space-y-4">
    <PageHeader title={<Message text="Orders" />}>
      <Button type="button" variant="outline" onClick={() => router.refresh()}>
        <RefreshCw aria-hidden="true" /><Message text="Refresh" />
      </Button>
    </PageHeader>

    <Form className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4" action={orderRoute.page} key={query}>
      {sessionId && <input type="hidden" name="sessionId" value={sessionId} />}
      <div className="min-w-36 flex-1 @min-[34rem]:max-w-64">
        <Field label="Order number">
          <Input className="h-10" name="search" maxLength={100} defaultValue={filters.get("search") ?? ""} />
        </Field>
      </div>
      <div className="min-w-36 flex-1 @min-[34rem]:max-w-64">
        <Field label="Table number">
          <Input className="h-10" name="table" maxLength={32} defaultValue={filters.get("table") ?? ""} />
        </Field>
      </div>
      <div className="min-w-36 flex-1 @min-[34rem]:max-w-48">
        <Field label="Status">
          <FieldSelect name="status" aria-label={t("Status")} defaultValue={filters.get("status") ?? ""}>
            <SelectOption value="">{t("All statuses")}</SelectOption>
            {states.map(value => <SelectOption key={value} value={value}>{orderStatus(value, locale)}</SelectOption>)}
          </FieldSelect>
        </Field>
      </div>
      <Button type="submit" variant="secondary" className="h-10"><Filter aria-hidden="true" /><Message text="Apply filters" /></Button>
      {filtered && <Button asChild variant="ghost"><Link href={resetLink}><Message text="Clear filters" /></Link></Button>}
      {sessionId && <Button asChild variant="ghost" className="ms-auto"><Link href={orderRoute.page}><Message text="All table sessions" /></Link></Button>}
    </Form>

    {result.items.length ? <div className="overflow-hidden rounded-xl border bg-card">
      <div className={`${columns} hidden bg-muted/65 px-4 py-2.5 text-xs font-medium text-muted-foreground @min-[54rem]:grid`} aria-hidden="true">
        <Message text="Order" /><Message text="Items" /><Message text="Status" /><Message text="Total" />
      </div>
      <ul className="divide-y border-t @max-[54rem]:border-t-0" aria-label={t("Orders")}>
        {result.items.map(order => {
          const title = t("Order {number}", { number: order.number });
          const preview = order.items.slice(0, 2).map(item => `${item.quantity} × ${localized(locale, item.name, item.nameKh)}`).join(" · ");
          const extra = order.items.length - 2;
          const showReady = canServe && order.status !== "READY" && order.items.some(item => item.status === "READY");
          return <li key={order.id}>
            <Collapsible>
              <div className={`${columns} grid-cols-[minmax(0,1fr)_auto] gap-y-2 px-4 py-3`}>
                <div className="min-w-0">
                  <h2 className="font-semibold [overflow-wrap:anywhere]">{title}</h2>
                  <p className="text-sm text-muted-foreground"><Message text="Table" /> {order.tableNumber}</p>
                  {order.createdAt && <time className="text-xs text-muted-foreground" dateTime={order.createdAt} suppressHydrationWarning>
                    {displayDateTime(order.createdAt)}
                  </time>}
                </div>
                <div className="col-span-2 row-start-2 min-w-0 text-sm text-muted-foreground @min-[54rem]:col-auto @min-[54rem]:row-auto">
                  <p className="truncate" title={preview}>{preview}</p>
                  {extra > 0 && <p className="text-xs"><Message text="+{count} more" values={{ count: extra }} /></p>}
                </div>
                <div className="col-start-2 row-start-1 justify-self-end @min-[54rem]:col-auto @min-[54rem]:row-auto @min-[54rem]:justify-self-start">
                  <Badge variant={statusVariants[order.status]}>{orderStatus(order.status, locale)}</Badge>
                  {showReady && <p className="mt-1 text-xs font-medium text-success"><Message text="Items ready" /></p>}
                </div>
                <p className="row-start-3 text-sm font-semibold tabular-nums @min-[54rem]:row-auto">{formatMoney(order.amounts.total, order.currency, locale)}</p>
                <div className="col-span-2 flex flex-wrap items-center justify-end gap-2 @min-[30rem]:col-span-1 @min-[30rem]:row-start-3 @min-[54rem]:row-auto">
                  {order.status === "PENDING" && canConfirm && <Button type="button" disabled={busy}
                    onClick={() => void change(`${order.id}/confirm`, t("Order {number} confirmed.", { number: order.number }))}>
                    <Check aria-hidden="true" /><Message text="Confirm order" />
                  </Button>}
                  <CollapsibleTrigger asChild>
                    <Button type="button" variant="outline" aria-label={t("Details for {number}", { number: order.number })} className="group/details">
                      <Message text="Details" /><ChevronDown aria-hidden="true" className="transition-transform group-data-[state=open]/details:rotate-180" />
                    </Button>
                  </CollapsibleTrigger>
                </div>
              </div>
              <CollapsibleContent className="border-t bg-muted/35 px-4 py-4">
                <div className="grid gap-4 @min-[44rem]:grid-cols-[minmax(0,1fr)_minmax(12rem,16rem)]">
                  <ul className="divide-y rounded-lg border bg-card px-3">
                    {order.items.map(item => {
                      const name = localized(locale, item.name, item.nameKh);
                      return <li key={item.id} className="py-3 text-sm">
                        <div className="flex items-start justify-between gap-3">
                          <p className="min-w-0 font-medium wrap-break-word">{item.quantity} × {name}
                            {item.variantName && ` · ${localized(locale, item.variantName, item.variantNameKh)}`}</p>
                          <span className="shrink-0 tabular-nums">{formatMoney(item.lineTotal, order.currency, locale)}</span>
                        </div>
                        {!!item.modifiers.length && <p className="text-muted-foreground">{item.modifiers.map(modifier =>
                          localized(locale, modifier.name, modifier.nameKh)).join(" · ")}</p>}
                        {item.instructions && <p className="mt-1 rounded-md bg-warning-surface px-2 py-1 text-warning">
                          <strong><Message text="Notes" /></strong> · {item.instructions}
                        </p>}
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {item.status && <Badge variant={statusVariants[item.status]}>{orderStatus(item.status, locale)}</Badge>}
                          {item.cancellationReason && <p className="text-error">{item.cancellationReason}</p>}
                          {item.status === "READY" && canServe && <Button type="button" size="sm" disabled={busy}
                            onClick={() => void change(`${order.id}/items/${item.id}/serve`, t("Item marked served."))}>
                            <Check aria-hidden="true" /><Message text="Serve" />
                          </Button>}
                          {canCancel && item.status && cancellable.includes(item.status) && <RowActions name={name} disabled={busy}>
                            <DropdownMenuItem variant="destructive" onSelect={() => choose(order, "Cancel", item.id)}>
                              <X aria-hidden="true" /><Message text="Cancel item" />
                            </DropdownMenuItem>
                          </RowActions>}
                        </div>
                      </li>;
                    })}
                  </ul>
                  <div className="space-y-3 rounded-lg border bg-card p-3">
                    <Totals amounts={order.amounts} currency={order.currency} lang={locale} />
                    {order.rejectionReason && <p className="text-sm text-error">{order.rejectionReason}</p>}
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" onClick={() => void showHistory(order)}>
                        <History aria-hidden="true" /><Message text="History" />
                      </Button>
                      <RowActions name={title} disabled={busy}>
                        {order.status === "PENDING" && canReject && <DropdownMenuItem variant="destructive" onSelect={() => choose(order, "Reject")}>
                          <X aria-hidden="true" /><Message text="Reject order" />
                        </DropdownMenuItem>}
                        {canCancel && cancellable.includes(order.status) && !order.items.some(item => item.status === "SERVED") &&
                          <DropdownMenuItem variant="destructive" onSelect={() => choose(order, "Cancel")}>
                            <X aria-hidden="true" /><Message text="Cancel order" />
                          </DropdownMenuItem>}
                      </RowActions>
                    </div>
                  </div>
                </div>
              </CollapsibleContent>
            </Collapsible>
          </li>;
        })}
      </ul>
    </div> : <div className="grid justify-items-center gap-3 rounded-xl border border-dashed bg-card px-4 py-12 text-center">
      <ClipboardList className="size-7 text-muted-foreground" aria-hidden="true" />
      <p className="font-medium"><Message text={filtered ? "No orders match your filters." : "No orders yet."} /></p>
      {filtered && <Button asChild variant="outline"><Link href={resetLink}><Message text="Clear filters" /></Link></Button>}
    </div>}

    {(result.items.length > 0 || result.page > 1) && <nav aria-label={t("Order pages")} className="flex flex-wrap items-center justify-between gap-2 text-sm">
      {result.items.length > 0 && <p className="text-muted-foreground"><Message text="Showing {start}–{end} of {total}" values={{
        start: (result.page - 1) * result.pageSize + 1,
        end: (result.page - 1) * result.pageSize + result.items.length,
        total: result.total,
      }} /></p>}
      <div className="ms-auto flex gap-2">
        {result.page > 1 && <Button asChild variant="outline"><Link href={pageLink(result.page - 1)}><Message text="Previous" /></Link></Button>}
        {result.total > result.pageSize * result.page && <Button asChild variant="outline"><Link href={pageLink(result.page + 1)}><Message text="Next" /></Link></Button>}
      </div>
    </nav>}

    <Dialog open={Boolean(history)} onOpenChange={open => { if (!open) setHistory(undefined); }}>
      {history && <DialogContent className="max-h-[85dvh] overflow-auto">
        <DialogHeader>
          <DialogTitle><Message text="History" /></DialogTitle>
          <DialogDescription><Message text="Order {number}" values={{ number: history.order.number }} /></DialogDescription>
        </DialogHeader>
        <ol className="divide-y rounded-lg border px-3">
          {history.items.map((entry, index) => {
            const line = history.order.items.find(item => item.id === entry.itemId);
            return <li key={index} className="space-y-0.5 py-2 text-sm">
              <p className="font-medium">{line && `${localized(locale, line.name, line.nameKh)} · `}{orderStatus(entry.status, locale)}</p>
              {entry.reason && <p>{entry.reason}</p>}
              {entry.at && <time dateTime={entry.at} className="text-xs text-muted-foreground">{displayDateTime(entry.at)}</time>}
            </li>;
          })}
        </ol>
      </DialogContent>}
    </Dialog>

    <Dialog open={Boolean(selected)} onOpenChange={open => { if (!open && !busy) setSelected(null); }}>
      {selected && <DialogContent showCloseButton={!busy}>
        <DialogHeader>
          <DialogTitle><Message text={selected.action === "Reject" ? "Reject order" : selected.itemId ? "Cancel item" : "Cancel order"} /></DialogTitle>
          <DialogDescription><Message text="Order {number}" values={{ number: selected.order.number }} /></DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={submit}>
          <QuickReason key={selected.order.id + ":" + (selected.itemId ?? "")} label="Reason shown to the guest" reasons={cancellationReasons} disabled={busy} />
          {formError && <Alert variant="destructive">{formError}</Alert>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setSelected(null)}><Message text="Back" /></Button>
            <Button type="submit" variant="destructive" disabled={busy}>
              <Message text={selected.action === "Reject" ? "Reject order" : "Confirm cancellation"} />
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>}
    </Dialog>
  </section>;
}
