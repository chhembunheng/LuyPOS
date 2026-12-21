"use client";

import { Message, useMessages, usePreferences } from "@/features/preferences/provider";
import { FieldSelect, SelectOption } from "@/components/field-select";
import axios from "axios";
import { ArrowLeft, ArrowRight, Expand, Minimize, Plus, QrCode } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { orderingQrPermissions } from "@/features/dining/routes";
import { OrderingQrPanel } from "@/features/dining/table-panels";
import type { AreaOption, DiningPage, DiningTable, SessionResponse, TableState } from "@/features/dining/types";
import { can, orderRoute, type EmployeeSession } from "@/features/identity/access";
import type { Menu, Order, OrderPage } from "@/features/ordering/types";
import { formatMoney, localized, orderStatus } from "@/features/ordering/guest-ui";
import { getApiErrorMessage } from "@/lib/api-error";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";
import { ManualCart } from "./manual-cart";
import { billingApi, invoicePage, invoiceRoute, restaurantApi, waiterRoute } from "./routes";
import { financeRoutes } from "@/features/finance/routes";
import type { Invoice } from "./types";

const tableStatus: Record<TableState, { label: string; variant: BadgeProps["variant"] }> = {
  AVAILABLE: { label: "Available", variant: "success" },
  OCCUPIED: { label: "Occupied", variant: "secondary" },
  BILL_REQUESTED: { label: "Bill requested", variant: "warning" },
  CLEANING: { label: "Cleaning", variant: "secondary" },
  OUT_OF_SERVICE: { label: "Out of service", variant: "destructive" },
};
const pageSize = 48;
const inputClass = "min-h-11 rounded-md border border-input bg-card px-3";

export function CashierPos({ employee, initial, areas }: {
  employee: EmployeeSession; initial: DiningPage<DiningTable>; areas: AreaOption[];
}) {
  const t = useMessages();
  const { locale } = usePreferences();
  const [page, setPage] = useState(initial);
  const [area, setArea] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const currentTable = useRef<number | null>(null);
  const [qrSessionId, setQrSessionId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const version = useRef(0);
  const [information, setInformation] = useState("");
  const [orderPage, setOrderPage] = useState<OrderPage | null>(null);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [menu, setMenu] = useState<{ sessionId: number; data: Menu } | null>(null);
  const [discount, setDiscount] = useState("");
  const [discountReason, setDiscountReason] = useState("");
  const [showMenu, setShowMenu] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const ownsFullscreen = useRef(false);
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

  useEffect(() => {
    function onFullscreenChange() {
      if (ownsFullscreen.current && !document.fullscreenElement) {
        ownsFullscreen.current = false;
        setFullscreen(false);
      }
    }
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      if (ownsFullscreen.current && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    };
  }, []);

  async function toggleFullscreen() {
    if (fullscreen) {
      if (ownsFullscreen.current && document.fullscreenElement) {
        await document.exitFullscreen().catch(() => setError(t("Fullscreen could not be closed.")));
      } else {
        setFullscreen(false);
      }
      return;
    }

    setFullscreen(true);
    if (document.fullscreenEnabled && !document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen();
        ownsFullscreen.current = true;
      } catch {
        // Keep the cashier workspace expanded when the browser blocks native fullscreen.
      }
    }
  }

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
    setQrSessionId(null);
    setInformation("");
    setDiscount("");
    setDiscountReason("");
    if (table) void run(() => loadSelected(table));
    else version.current += 1;
  }

  const table = page.items.find(x => x.id === selected);
  const seating = table?.session;
  const currentMenu = menu && menu.sessionId === seating?.id && seating.status === "OPEN" ? menu.data : null;
  const productView = showMenu && currentMenu !== null;

  function openMenu() {
    if (!seating) return;
    if (currentMenu) {
      setShowMenu(true);
      return;
    }
    void run(async () => {
      const result = await axios.get<Menu>(restaurantApi(billingApi.menu(seating.id)));
      setMenu({ sessionId: seating.id, data: result.data });
      setShowMenu(true);
    });
  }

  function issueInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!seating) return;
    void run(async () => {
      const result = await axios.post<Invoice>(restaurantApi(billingApi.session(seating.id)), {
        discount: discount ? Number(discount) : 0, discountReason: discountReason.trim() || null,
      });
      setInvoice(result.data);
      setShowMenu(false);
      setInformation(t("Invoice issued."));
      await loadTables(page.page, area);
    });
  }

  function orderSaved(order: Order) {
    setInformation(t("Order {number} placed. Confirm it to send the items to preparation.", { number: order.number }));
    refresh();
  }

  return <section className={`@container ${fullscreen ? "fixed inset-0 z-40 overflow-auto overscroll-contain bg-background px-4 sm:px-6" : ""}`}>
    <header className={`flex flex-wrap items-center justify-between gap-3 ${fullscreen ? "sticky top-0 z-20 bg-background py-4" : "pb-4"}`}>
      <h1 className="text-3xl font-semibold tracking-tight"><Message text="Cashier POS" /></h1>
      <div className="flex flex-wrap gap-2">
        <div className="flex flex-wrap gap-2">
          {can(employee, "shift.view") && <Button variant="outline" asChild><Link href={financeRoutes.shifts}><Message text="Cashier shifts" /></Link></Button>}
          {hasInvoice && <Button variant="outline" asChild><Link href={invoiceRoute}><Message text="Invoice history" /></Link></Button>}
        </div>
        <Button type="button" variant="outline" aria-pressed={fullscreen} onClick={() => void toggleFullscreen()}>
          {fullscreen ? <Minimize aria-hidden="true" /> : <Expand aria-hidden="true" />}
          <Message text={fullscreen ? "Exit fullscreen" : "Fullscreen"} />
        </Button>
      </div>
    </header>

    {error && <Alert variant="destructive" className="mb-4">{error}</Alert>}
    {!table ? <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold"><Message text="Choose a table" /></h2>
        <div className="w-full sm:w-60">
          <FieldSelect aria-label={t("Dining area")} value={area} disabled={busy} onValueChange={next => {
            setArea(next);
            select(null);
            void run(() => loadTables(1, next));
          }}>
            <SelectOption value="">{t("All dining areas")}</SelectOption>
            {areas.map(item => <SelectOption key={item.id} value={item.id}>{localized(locale, item.name, item.nameKh)}</SelectOption>)}
          </FieldSelect>
        </div>
      </div>
      {!page.items.length && <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        <Message text="No tables in this area." />
      </p>}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,9.5rem),1fr))] gap-3">
        {page.items.map(item => <button key={item.id} type="button" disabled={busy}
          className="flex min-h-28 min-w-0 flex-col items-start gap-2 rounded-lg border bg-background p-3 text-left transition-colors enabled:hover:border-ring enabled:hover:bg-accent/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
          onClick={() => select(item)}>
          <strong className="w-full break-words text-base">{item.number}</strong>
          {item.displayName !== item.number && <span className="w-full break-words text-sm text-muted-foreground">{item.displayName}</span>}
          <Badge className="mt-auto" variant={tableStatus[item.state]?.variant}>
            <Message text={tableStatus[item.state]?.label ?? item.state} />
          </Badge>
        </button>)}
      </div>
      {(page.page > 1 || page.page * page.pageSize < page.total) && <nav className="flex justify-end gap-2" aria-label={t("Table pages")}>
        {page.page > 1 && <Button type="button" variant="outline" disabled={busy} onClick={() => void run(() => loadTables(page.page - 1, area))}>
          <Message text="Previous" />
        </Button>}
        {page.page * page.pageSize < page.total && <Button type="button" variant="outline" disabled={busy} onClick={() => void run(() => loadTables(page.page + 1, area))}>
          <Message text="Next" />
        </Button>}
      </nav>}
    </section> : <div className="space-y-4 pb-4">
      <section className="rounded-xl border bg-card p-4">
        <Button type="button" variant="ghost" className="-ms-2 mb-2 px-2" disabled={busy} onClick={() => select(null)}>
          <ArrowLeft aria-hidden="true" /><Message text="Change table" />
        </Button>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold [overflow-wrap:anywhere]"><Message text="Table" /> {table.number}</h2>
              <Badge variant={tableStatus[table.state]?.variant}><Message text={tableStatus[table.state]?.label ?? table.state} /></Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{table.areaName}
              {table.displayName !== table.number && ` · ${table.displayName}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {table.state === "AVAILABLE" && can(employee, "table.open") && <Button type="button" disabled={busy} onClick={() => void run(async () => {
              const result = await axios.post<SessionResponse>(restaurantApi(`tables/${table.id}/sessions`), {});
              setQrSessionId(result.data.id);
              await loadTables(page.page, area);
            })}><Message text="Open table" /></Button>}
            {seating?.status === "OPEN" &&
              orderingQrPermissions.some(permission => can(employee, permission)) &&
              <Button type="button" variant="outline" disabled={busy} onClick={() => setQrSessionId(seating.id)}>
                <QrCode aria-hidden="true" /><Message text="Show ordering QR" />
              </Button>}
            {seating?.status === "OPEN" && (canEdit || canCreate) && !productView && <Button type="button" disabled={busy} onClick={openMenu}>
              <Plus aria-hidden="true" /><Message text="Manual order" />
            </Button>}
            {productView && <Button type="button" variant="outline" onClick={() => setShowMenu(false)}>
              <ArrowLeft aria-hidden="true" /><Message text="Table overview" />
            </Button>}
            {can(employee, "service.view") && <Button variant="ghost" asChild><Link href={waiterRoute}><Message text="Waiter" /></Link></Button>}
          </div>
        </div>
        {seating?.status === "OPEN" && seating.id === qrSessionId &&
          <OrderingQrPanel key={seating.id} sessionId={seating.id} tableNumber={table.number} close={() => setQrSessionId(null)} />}
      </section>

      {information && <Alert role="status">{information}</Alert>}
      {seating && currentMenu && <div hidden={!productView}>
        <ManualCart key={seating.id} sessionId={seating.id} initial={currentMenu} canCreate={canCreate} canEdit={canEdit} onSaved={orderSaved} />
      </div>}
      {seating && !productView && <div className="grid items-start gap-4 @min-[52rem]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {hasOrders && <section className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <h3 className="font-semibold"><Message text="Recent orders" /></h3>
            <Button variant="ghost" size="sm" asChild>
              <Link href={`${orderRoute.page}?sessionId=${seating.id}`}><Message text="All table orders" /><ArrowRight aria-hidden="true" /></Link>
            </Button>
          </header>
          {!orderPage && <p role="status" className="p-4 text-sm text-muted-foreground"><Message text={busy ? "Loading…" : "Orders could not be loaded."} /></p>}
          {orderPage?.items.length === 0 && <p className="p-4 text-sm text-muted-foreground"><Message text="No orders at this table yet." /></p>}
          <ul className="divide-y">
            {orderPage?.items.slice(0, 10).map(order => <li key={order.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <div className="min-w-0 flex-1 basis-48">
                <div className="flex flex-wrap items-center gap-2">
                  <strong>{order.number}</strong>
                  <Badge variant={order.status === "PENDING" ? "warning" : undefined}>{orderStatus(order.status, locale)}</Badge>
                </div>
                <p className="mt-1 truncate text-muted-foreground">
                  {order.items.map(item => `${item.quantity} × ${localized(locale, item.name, item.nameKh)}`).join(" · ")}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold tabular-nums">{formatMoney(order.amounts.total, order.currency, locale)}</span>
                {order.status === "PENDING" && can(employee, "order.confirm") && <Button size="sm" type="button" disabled={busy}
                  onClick={() => void run(async () => {
                    await axios.post(restaurantApi(`orders/${order.id}/confirm`));
                    await loadTables(page.page, area);
                  })}><Message text="Confirm" /></Button>}
              </div>
            </li>)}
          </ul>
        </section>}

        {(hasInvoice || (seating.status === "OPEN" && can(employee, "table.bill"))) && <section className="min-w-0 rounded-xl border bg-card">
          <h3 className="border-b px-4 py-3 font-semibold"><Message text="Checkout" /></h3>
          <div className="space-y-3 p-4">
            {invoice ? <>
              <p className="text-sm text-muted-foreground">{invoice.number} <Message text="· Balance" /></p>
              <p className="text-2xl font-semibold tabular-nums">{formatMoney(invoice.balance, invoice.currency, locale)}</p>
              <Button asChild><Link href={invoicePage(invoice.id)}><Message text="Open invoice" /><ArrowRight aria-hidden="true" /></Link></Button>
            </> : <>
              {seating.status === "OPEN" && can(employee, "table.bill") && <Button type="button" disabled={busy} variant="outline" onClick={() => void run(async () => {
                await axios.post(restaurantApi(`table-sessions/${seating.id}/bill`));
                setShowMenu(false);
                await loadTables(page.page, area);
              })}><Message text="Request bill" /></Button>}
              {hasInvoice && can(employee, "payment.create") && <form className="space-y-3" onSubmit={issueInvoice}>
                <p className="text-sm text-muted-foreground"><Message text="Serve or resolve all active orders before issuing the invoice." /></p>
                {can(employee, "discount.apply") && <details className="rounded-lg border p-3">
                  <summary className="cursor-pointer text-sm font-medium"><Message text="Discount" /></summary>
                  <div className="mt-3 grid gap-2">
                    <label className="grid gap-1 text-sm"><Message text="Discount in order currency" />
                      <input type="number" min="0" step="0.01" className={inputClass} value={discount} onChange={event => setDiscount(event.target.value)} />
                    </label>
                    <label className="grid gap-1 text-sm"><Message text="Discount reason" />
                      <input className={inputClass} maxLength={300} value={discountReason} required={Number(discount) > 0}
                        onInvalid={event => event.currentTarget.closest("details")?.setAttribute("open", "")}
                        onChange={event => setDiscountReason(event.target.value)} />
                    </label>
                  </div>
                </details>}
                <Button type="submit" variant="secondary" disabled={busy}><Message text="Issue invoice" /></Button>
              </form>}
              {hasInvoice && !can(employee, "payment.create") && <p className="text-sm text-muted-foreground"><Message text="No invoice issued yet." /></p>}
            </>}
          </div>
        </section>}
      </div>}
    </div>}
  </section>;
}
