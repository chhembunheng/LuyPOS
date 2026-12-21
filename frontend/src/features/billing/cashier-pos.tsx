"use client";

import { Message, useMessages } from "@/features/preferences/provider";
import { FieldSelect, SelectOption } from "@/components/field-select";
import axios from "axios";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { AreaOption, DiningPage, DiningTable, IssuedPin } from "@/features/dining/types";
import { can, orderRoute, type EmployeeSession } from "@/features/identity/access";
import type { Menu, Order, OrderPage } from "@/features/ordering/types";
import { getApiErrorMessage } from "@/lib/api-error";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";
import { money, readable } from "./display";
import { ManualCart } from "./manual-cart";
import { billingApi, invoicePage, invoiceRoute, restaurantApi, waiterRoute } from "./routes";
import type { Invoice } from "./types";

const statusStyle: Record<string, string> = {
  AVAILABLE: "border-success-border bg-success-surface", OCCUPIED: "border-info-border bg-info-surface",
  BILL_REQUESTED: "border-warning-border bg-accent", CLEANING: "border-info-border bg-info-surface",
  OUT_OF_SERVICE: "border-border bg-muted",
};
const pageSize = 48;
const inputClass = "min-h-11 rounded-md border border-input bg-card px-3";

export function CashierPos({ employee, initial, areas }: {
  employee: EmployeeSession; initial: DiningPage<DiningTable>; areas: AreaOption[];
}) {
  const t = useMessages();
  const [page, setPage] = useState(initial);
  const [area, setArea] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const currentTable = useRef<number | null>(null);
  const [pin, setPin] = useState<IssuedPin | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const version = useRef(0);
  const [information, setInformation] = useState("");
  const [orderPage, setOrderPage] = useState<OrderPage | null>(null);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [discount, setDiscount] = useState("");
  const [discountReason, setDiscountReason] = useState("");
  const [showMenu, setShowMenu] = useState(false);
  const hasOrders = can(employee, "order.view");
  const hasInvoice = can(employee, "payment.view");
  const canEdit = can(employee, "order.update");
  const canCreate = can(employee, "order.create");

  const loadSelected = useCallback(async (table: DiningTable | undefined) => {
    const ticket = ++version.current;
    if (!table?.session) {
      setOrderPage(null);
      setInvoice(null);
      return;
    }
    const id = table.session.id;
    const [orders, bill] = await Promise.all([
      hasOrders ? axios.get<OrderPage>(restaurantApi("orders"), { params: { sessionId: id } }) : undefined,
      hasInvoice ? axios.get<Invoice>(restaurantApi(billingApi.session(id))) : undefined,
    ]);
    if (ticket !== version.current) return;
    setOrderPage(orders?.data ?? null);
    setInvoice(bill?.status === 200 ? bill.data : null);
  }, [hasInvoice, hasOrders]);

  const loadTables = useCallback(async (pageNumber: number, areaId: string) => {
    const result = await axios.get<DiningPage<DiningTable>>(restaurantApi("tables"), {
      params: { active: true, page: pageNumber, pageSize, areaId: areaId || undefined },
    });
    setPage(result.data);
    await loadSelected(result.data.items.find(x => x.id === currentTable.current));
  }, [loadSelected]);

  const refresh = useCallback(() => {
    void loadTables(page.page, area).catch(failure => setError(getApiErrorMessage(failure, "The table dashboard could not be refreshed.")));
  }, [area, loadTables, page.page]);

  useWorkspaceUpdates("staff", refresh);
  useEffect(() => {
    const timer = window.setInterval(refresh, 15000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await action(); }
    catch (failure) { setError(getApiErrorMessage(failure, "The cashier operation could not be completed.")); }
    finally { setBusy(false); }
  }

  function select(table: DiningTable | null) {
    currentTable.current = table?.id ?? null;
    setSelected(currentTable.current);
    setOrderPage(null);
    setInvoice(null);
    setMenu(null);
    setShowMenu(false);
    setPin(null);
    setInformation("");
    setDiscount("");
    setDiscountReason("");
    void run(() => loadSelected(table ?? undefined));
  }

  const table = page.items.find(x => x.id === selected);
  const seating = table?.session;
  const productView = showMenu && menu && seating?.status === "OPEN";

  function issueInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!seating) return;
    void run(async () => {
      const result = await axios.post<Invoice>(restaurantApi(billingApi.session(seating.id)), {
        discount: discount ? Number(discount) : 0, discountReason: discountReason || null,
      });
      setInvoice(result.data);
      setShowMenu(false);
      setInformation("Invoice issued.");
      await loadTables(page.page, area);
    });
  }

  function orderSaved(order: Order) {
    setInformation(`Order ${order.number} placed. Confirm it to send the items to preparation.`);
    refresh();
  }

  return <section className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-semibold"><Message text="Cashier POS" /></h1>
      {hasInvoice && <Button variant="outline" asChild><Link href={invoiceRoute}><Message text="Invoice history" /></Link></Button>}
    </header>
    {error && <Alert variant="destructive" role="alert">{error}</Alert>}
    <div className="grid gap-5 lg:grid-cols-[minmax(14rem,21rem)_1fr]">
      <section className="space-y-3">
        <FieldSelect aria-label={t("Dining area")} value={area} onValueChange={selectedValue => {
          const next = selectedValue;
          setArea(next);
          select(null);
          void run(() => loadTables(1, next));
        }}>
          <SelectOption value=""><Message text="All dining areas" /></SelectOption>
          {areas.map(item => <SelectOption key={item.id} value={item.id}>{item.name}</SelectOption>)}
        </FieldSelect>
        {!page.items.length && <p><Message text="No tables in this area." /></p>}
        <div className="grid grid-cols-2 gap-2">
          {page.items.map(item => <button key={item.id} type="button" aria-pressed={selected === item.id} disabled={busy}
            className={`min-h-24 rounded-lg border p-3 text-left ${statusStyle[item.state] ?? "bg-card"} ${selected === item.id ? "ring-2 ring-ring" : ""}`}
            onClick={() => select(item)}>
            <strong className="block text-lg">{item.number}</strong>
            <span className="block truncate text-sm">{item.displayName}</span>
            <span className="text-xs">{readable(item.state)}</span>
          </button>)}
        </div>
        <nav className="flex gap-2" aria-label={t("Table pages")}>
          {page.page > 1 && <Button variant="outline" size="sm" disabled={busy} onClick={() => { select(null); void run(() => loadTables(page.page - 1, area)); }}><Message text="Previous" /></Button>}
          {page.page * page.pageSize < page.total && <Button variant="outline" size="sm" disabled={busy}
            onClick={() => { select(null); void run(() => loadTables(page.page + 1, area)); }}><Message text="Next" /></Button>}
        </nav>
      </section>
      <section className="min-w-0 rounded-xl border bg-muted p-4">
        {!table && <p><Message text="Select a table to open it, enter orders, or start checkout." /></p>}
        {table && <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="text-xl font-semibold"><Message text="Table" /> {table.number}</h2>
              <p className="text-sm text-muted-foreground">{table.areaName} · {readable(table.state)}</p></div>
            <div className="flex flex-wrap gap-2">
              {table.state === "AVAILABLE" && can(employee, "table.open") && <Button type="button" disabled={busy} onClick={() => void run(async () => {
                const result = await axios.post<IssuedPin>(restaurantApi(`tables/${table.id}/sessions`), {});
                setPin(result.data);
                await loadTables(page.page, area);
              })}><Message text="Open table" /></Button>}
              {seating?.status === "OPEN" && can(employee, "table.bill") && <Button type="button" disabled={busy} variant="outline"
                onClick={() => void run(async () => {
                  await axios.post(restaurantApi(`table-sessions/${seating.id}/bill`));
                  setShowMenu(false);
                  await loadTables(page.page, area);
                })}><Message text="Request bill" /></Button>}
              {seating && hasOrders && <Button variant="outline" asChild><Link href={`${orderRoute.page}?sessionId=${seating.id}`}><Message text="All table orders" /></Link></Button>}
              {can(employee, "service.view") && <Button variant="outline" asChild><Link href={waiterRoute}><Message text="Waiter" /></Link></Button>}
            </div>
          </div>
          {pin && pin.session.id === seating?.id && <Alert role="status"><Message text="Guest PIN" /> <strong className="ml-2 font-mono tracking-widest">{pin.pin}</strong></Alert>}
          {information && <Alert role="status">{information}</Alert>}
          {seating && <>
            {orderPage && <div className="divide-y rounded-lg border bg-card">
              {orderPage.items.slice(0, 10).map(order => <div key={order.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                <div><strong>{order.number}</strong><span className="ml-2">{readable(order.status)}</span>
                  <p className="text-muted-foreground">{order.items.map(item => `${item.quantity} × ${item.name}`).join(", ")}</p></div>
                <div className="flex items-center gap-2"><span>{money(order.amounts.total, order.currency)}</span>
                  {order.status === "PENDING" && can(employee, "order.confirm") && <Button size="sm" type="button" disabled={busy}
                    onClick={() => void run(async () => {
                      await axios.post(restaurantApi(`orders/${order.id}/confirm`));
                      await loadTables(page.page, area);
                    })}><Message text="Confirm" /></Button>}</div>
              </div>)}
              {!orderPage.items.length && <p className="p-3 text-sm"><Message text="No orders at this table yet." /></p>}
            </div>}
            {seating.status === "OPEN" && (canEdit || canCreate) && !showMenu && <Button type="button" disabled={busy}
              onClick={() => void run(async () => {
                const result = await axios.get<Menu>(restaurantApi(billingApi.menu(seating.id)));
                setMenu(result.data);
                setShowMenu(true);
              })}><Message text="Manual order" /></Button>}
            {productView && <ManualCart key={seating.id} sessionId={seating.id} initial={menu} canCreate={canCreate} canEdit={canEdit} onSaved={orderSaved} />}
            {invoice ? <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3">
              <p><strong>{invoice.number}</strong> <Message text="· Balance" /> {money(invoice.balance, invoice.currency)}</p>
              <Button asChild><Link href={invoicePage(invoice.id)}><Message text="Open invoice" /></Link></Button>
            </div> : hasInvoice && can(employee, "payment.create") && <form className="space-y-3 rounded-lg border bg-card p-3" onSubmit={issueInvoice}>
              <h3 className="font-semibold"><Message text="Issue invoice" /></h3>
              <p className="text-sm text-muted-foreground"><Message text="Serve or resolve all active orders before issuing the invoice." /></p>
              {can(employee, "discount.apply") && <div className="grid gap-2 md:grid-cols-2">
                <label className="grid gap-1 text-sm"><Message text="Discount in order currency" />
                  <input type="number" min="0" step="0.01" className={inputClass} value={discount} onChange={event => setDiscount(event.target.value)} /></label>
                <label className="grid gap-1 text-sm"><Message text="Discount reason" />
                  <input className={inputClass} maxLength={300} required={Number(discount) > 0} value={discountReason}
                    onChange={event => setDiscountReason(event.target.value)} /></label>
              </div>}
              <Button type="submit" variant="secondary" disabled={busy}><Message text="Issue invoice" /></Button>
            </form>}
          </>}
        </div>}
      </section>
    </div>
  </section>;
}

