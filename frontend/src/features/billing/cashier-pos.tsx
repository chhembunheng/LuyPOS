"use client";

import { QuickReason, discountReasons } from "@/components/quick-reason";

import { PageHeader } from "@/components/page-header";
import { toast } from "sonner";

import { Message, useMessages, usePreferences } from "@/features/preferences/provider";
import axios from "axios";
import { Armchair, ArrowLeft, ArrowRight, Check, Expand, Minimize, Plus, QrCode, ReceiptText, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { orderingQrPermissions } from "@/features/dining/routes";
import { OrderingQrPanel, QrPanel, TargetPanel } from "@/features/dining/table-panels";
import type { AreaOption, DiningPage, DiningTable, QrInfo, SessionResponse, SessionTarget, TakeawaySession } from "@/features/dining/types";
import { can, orderRoute, type EmployeeSession } from "@/features/identity/access";
import type { Menu, Order, OrderPage } from "@/features/ordering/types";
import { formatMoney, localized, orderStatus } from "@/features/ordering/guest-ui";
import { getApiErrorMessage } from "@/lib/api-error";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";
import { CashierTablePlan, CashierTableStatus } from "./cashier-table-plan";
import { ManualCart } from "./manual-cart";
import { billingApi, invoicePage, invoiceRoute, restaurantApi, waiterRoute } from "./routes";
import { financeRoutes } from "@/features/finance/routes";
import type { Invoice } from "./types";

const pageSize = 48;
const inputClass = "min-h-11 rounded-md border border-input bg-card px-3";
const takeawayPageSize = 24;

function takeawayCard(item: TakeawaySession): DiningTable {
  return { id: -item.session.id, number: item.number, displayName: item.number,
    diningAreaId: 0, areaName: "Takeaway", seatCapacity: 0, isActive: true,
    state: item.session.status === "BILL_REQUESTED" ? "BILL_REQUESTED" : "OCCUPIED", session: item.session };
}

export function CashierPos({ employee, initial, areas }: {
  employee: EmployeeSession; initial: DiningPage<DiningTable>; areas: AreaOption[];
}) {
  const t = useMessages();
  const { locale } = usePreferences();
  const [page, setPage] = useState(initial);
  const [takeaways, setTakeaways] = useState<DiningPage<TakeawaySession>>({ items: [], page: 1, pageSize: takeawayPageSize, total: 0 });
  const takeawayPage = useRef(1);
  const [area, setArea] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const currentTable = useRef<number | null>(null);
  const [qrSessionId, setQrSessionId] = useState<number | null>(null);
  const [qrInfo, setQrInfo] = useState<{ tableId: number; info: QrInfo } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const version = useRef(0);
  const tableRequest = useRef(0);
  const tableHeading = useRef<HTMLHeadingElement>(null);
  const [orderPage, setOrderPage] = useState<OrderPage | null>(null);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [menu, setMenu] = useState<{ sessionId: number; data: Menu } | null>(null);
  const [targetPanel, setTargetPanel] = useState<{ kind: "transfer" | "merge"; sessionId: number; targets: SessionTarget[] } | null>(null);
  const [discount, setDiscount] = useState("");
  const [discountMode, setDiscountMode] = useState<"fixed" | "percent">("fixed");
  const [discountReason, setDiscountReason] = useState("");
  const router = useRouter();
  const [showMenu, setShowMenu] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const ownsFullscreen = useRef(false);
  const hasOrders = can(employee, "order.view");
  const hasInvoice = can(employee, "payment.view");
  const canEdit = can(employee, "order.update");
  const canCreate = can(employee, "order.create");
  const canTakeaway = canCreate || canEdit;
  const canTableQr = can(employee, "table.qr.view");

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
    const request = ++tableRequest.current;
    const [result, takeawayResult] = await Promise.all([
      axios.get<DiningPage<DiningTable>>(restaurantApi("tables"), {
        params: { active: true, page: pageNumber, pageSize, areaId: areaId || undefined },
      }),
      canTakeaway ? axios.get<DiningPage<TakeawaySession>>(restaurantApi(billingApi.takeaways), {
        params: { page: takeawayPage.current, pageSize: takeawayPageSize },
      }) : undefined,
    ]);
    if (request !== tableRequest.current) return;
    setPage(result.data);
    if (takeawayResult) setTakeaways(takeawayResult.data);
    const cards = takeawayResult?.data.items.map(takeawayCard) ?? [];
    await loadSelected([...result.data.items, ...cards].find(x => x.id === currentTable.current));
  }, [canTakeaway, loadSelected]);

  const refresh = useCallback(() => {
    if (busy) return;
    void loadTables(page.page, area).catch(failure => setError(getApiErrorMessage(failure, "The table dashboard could not be refreshed.")));
  }, [area, busy, loadTables, page.page]);

  useWorkspaceUpdates("staff", refresh);
  useEffect(() => {
    void loadTables(1, "").catch(failure => setError(getApiErrorMessage(failure, "The table dashboard could not be refreshed.")));
  }, [loadTables]);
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
    if (table && table.id === currentTable.current) {
      tableHeading.current?.focus();
      return;
    }
    currentTable.current = table?.id ?? null;
    setSelected(currentTable.current);
    setOrderPage(null);
    setInvoice(null);
    setMenu(null);
    setShowMenu(false);
    setQrSessionId(null);
    setQrInfo(null);
    setTargetPanel(null);
    setDiscount("");
    setDiscountReason("");
    if (table) void run(() => loadSelected(table));
    else version.current += 1;
  }

  const table = [...page.items, ...takeaways.items.map(takeawayCard)].find(x => x.id === selected);
  function chooseTableTarget(kind: "transfer" | "merge", sessionId: number) {
    void run(async () => {
      const { data } = await axios.get<SessionTarget[]>(restaurantApi(`table-sessions/${sessionId}/targets`));
      setTargetPanel({ kind, sessionId, targets: data.filter(x => kind === "merge" ? x.sessionId !== null : x.sessionId === null) });
    });
  }
  function moveTable(target: SessionTarget) {
    if (!targetPanel) return;
    void run(async () => {
      await axios.post(restaurantApi(`table-sessions/${targetPanel.sessionId}/${targetPanel.kind}`),
        targetPanel.kind === "transfer" ? { tableId: target.tableId } : { targetSessionId: target.sessionId });
      toast.success(t(targetPanel.kind === "transfer" ? "Session transferred." : "Sessions merged."));
      select(null);
      await loadTables(page.page, area);
    });
  }
  const takeaway = (table?.id ?? 0) < 0;
  const seating = table?.session;
  const currentMenu = menu && menu.sessionId === seating?.id && seating.status === "OPEN" ? menu.data : null;
  const productView = showMenu && currentMenu !== null;
  const tableArea = areas.find(item => item.id === table?.diningAreaId);
  const roomName = takeaway ? t("Takeaway") : tableArea ? localized(locale, tableArea.name, tableArea.nameKh) : table?.areaName;
  const canRequestBill = seating?.status === "OPEN" && can(employee, "table.bill");

  useEffect(() => {
    if (selected !== null) tableHeading.current?.focus();
  }, [selected, productView]);

  function changeArea(next: string) {
    select(null);
    void run(async () => {
      await loadTables(1, next);
      setArea(next);
    });
  }

  function openMenu() {
    if (!seating) return;
    setQrSessionId(null);
    setQrInfo(null);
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

  function newTakeaway() {
    void run(async () => {
      const { data } = await axios.post<TakeawaySession>(restaurantApi(billingApi.takeaways), {});
      const card = takeawayCard(data);
      currentTable.current = card.id;
      setSelected(card.id);
      setOrderPage(null);
      setInvoice(null);
      setDiscount("");
      setDiscountReason("");
      setQrSessionId(null);
      setQrInfo(null);
      takeawayPage.current = 1;
      await loadTables(page.page, area);
      const result = await axios.get<Menu>(restaurantApi(billingApi.menu(data.session.id)));
      setMenu({ sessionId: data.session.id, data: result.data });
      setShowMenu(true);
    });
  }

  function issueInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!seating) return;
    void run(async () => {
      const result = await axios.post<Invoice>(restaurantApi(billingApi.session(seating.id)), {
        discount: discountMode === "fixed" ? Number(discount || 0) : 0,
        discountPercent: discountMode === "percent" ? Number(discount || 0) : null,
        discountReason: discountReason.trim() || null,
      });
      setInvoice(result.data);
      setShowMenu(false);
      toast.success(t("Invoice issued."));
      await loadTables(page.page, area);
      router.push(invoicePage(result.data.id));
    });
  }

  function orderSaved(order: Order) {
    if (order.status === "PENDING" && can(employee, "order.confirm")) {
      void run(async () => {
        try {
          await axios.post(restaurantApi(`orders/${order.id}/confirm`));
          toast.success(t("Order {number} confirmed.", { number: order.number }));
        } finally { await loadTables(page.page, area); }
      });
    } else {
      toast.success(t("Order {number} placed. Confirm it to send the items to preparation.", { number: order.number }));
      refresh();
    }
  }

  const recentOrders = seating && hasOrders && <section className="min-w-0 overflow-hidden rounded-xl border bg-card">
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
        <div className="min-w-0 flex-1 basis-40">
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
              toast.success(t("Order {number} confirmed.", { number: order.number }));
              await loadTables(page.page, area);
            })}><Message text="Confirm" /></Button>}
          {takeaway && order.status === "READY" && can(employee, "order.serve") && <Button size="sm" type="button" disabled={busy}
            onClick={() => void run(async () => {
              for (const line of order.items.filter(item => item.status === "READY"))
                await axios.post(restaurantApi(`orders/${order.id}/items/${line.id}/serve`));
              toast.success(t("Takeaway collected."));
              await loadTables(page.page, area);
            })}><Message text="Mark collected" /></Button>}
        </div>
      </li>)}
    </ul>
  </section>;

  const chargeable = orderPage?.items.filter(order => !["CANCELLED", "REJECTED"].includes(order.status)) ?? [];
  const subtotal = chargeable.reduce((sum, order) => sum + order.amounts.subtotal, 0);
  const orderTotal = chargeable.reduce((sum, order) => sum + order.amounts.total, 0);
  const orderCurrency = chargeable[0]?.currency;
  const completeOrderList = orderPage != null && orderPage.items.length === orderPage.total;
  const discountValue = Number(discount || 0);
  const estimatedDiscount = discountMode === "percent" ? subtotal * discountValue / 100 : discountValue;
  const estimatedTotal = subtotal > 0 ? Math.max(0, orderTotal * (1 - estimatedDiscount / subtotal)) : 0;
  const invalidDiscount = !Number.isFinite(discountValue) || discountValue < 0 ||
    (discountMode === "percent" ? discountValue > 100 : completeOrderList && discountValue > subtotal);
  const checkout = seating && (hasInvoice || canRequestBill) && <section className="min-w-0 rounded-xl border bg-card">
    <h3 className="flex items-center gap-2 border-b px-4 py-3 font-semibold">
      <ReceiptText className="size-4 text-muted-foreground" aria-hidden="true" /><Message text="Checkout" />
    </h3>
    <div className="space-y-3 p-4">
      {invoice ? <>
        <p className="text-sm text-muted-foreground">{invoice.number} <Message text="· Balance" /></p>
        <p className="text-2xl font-semibold tabular-nums">{formatMoney(invoice.balance, invoice.currency, locale)}</p>
        <Button asChild className="min-h-11 w-full">
          <Link href={invoicePage(invoice.id)}><Message text="Take payment" /><ArrowRight aria-hidden="true" /></Link>
        </Button>
      </> : <>
        {canRequestBill && <Button type="button" disabled={busy} variant="outline" className="min-h-11 w-full" onClick={() => void run(async () => {
          await axios.post(restaurantApi(`table-sessions/${seating.id}/bill`));
          toast.success(t("Bill requested"));
          setShowMenu(false);
          await loadTables(page.page, area);
        })}><Message text="Request bill" /></Button>}
        {hasInvoice && can(employee, "payment.create") && <form className="space-y-3" onSubmit={issueInvoice}>
          <p className="text-sm text-muted-foreground"><Message text="Serve or resolve all active orders before issuing the invoice." /></p>
          {can(employee, "discount.apply") && <Dialog>
            <DialogTrigger asChild><Button type="button" variant="outline" className="min-h-11 w-full"><Message text="Apply discount" />{Number(discount) > 0 ? ` · ${discount}${discountMode === "percent" ? "%" : ""}` : ""}</Button></DialogTrigger>
            <DialogContent className="max-h-[85dvh] overflow-auto">
            <DialogTitle><Message text="Apply discount" /></DialogTitle>
            <div className="grid gap-3">
              {completeOrderList && orderCurrency && <div className="space-y-1 rounded-lg bg-muted p-3 text-sm">
                <div className="flex justify-between"><Message text="Subtotal" /><strong>{formatMoney(subtotal, orderCurrency, locale)}</strong></div>
                <div className="flex justify-between"><Message text="Estimated total" /><strong>{formatMoney(estimatedTotal, orderCurrency, locale)}</strong></div>
              </div>}
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" variant={discountMode === "fixed" ? "secondary" : "outline"} onClick={() => { setDiscountMode("fixed"); setDiscount(""); }}><Message text="Fixed amount" /></Button>
                <Button type="button" variant={discountMode === "percent" ? "secondary" : "outline"} onClick={() => { setDiscountMode("percent"); setDiscount(""); }}><Message text="Percentage" /></Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {(discountMode === "percent" ? [5, 10, 15, 20] : orderPage?.items[0]?.currency === "KHR" ? [1000, 2000, 5000] : [1, 2, 5]).map(value =>
                  <Button key={value} type="button" variant={Number(discount) === value ? "secondary" : "outline"} onClick={() => setDiscount(String(value))}>{value}{discountMode === "percent" ? "%" : ""}</Button>)}
                <Button type="button" variant="ghost" onClick={() => { setDiscount(""); setDiscountReason(""); }}><Message text="Clear" /></Button>
              </div>
              <label className="grid gap-1 text-sm"><Message text={discountMode === "percent" ? "Percentage" : "Discount in order currency"} />
                <input type="number" min="0" max={discountMode === "percent" ? 100 : undefined} step={discountMode === "fixed" && orderPage?.items[0]?.currency === "KHR" ? 1 : 0.01} className={inputClass} value={discount} onChange={event => setDiscount(event.target.value)} />
              </label>
              <QuickReason label="Discount reason" reasons={discountReasons} required={Number(discount) > 0} value={discountReason} onChange={setDiscountReason} />
              <DialogClose asChild><Button type="button" disabled={invalidDiscount || (discountValue > 0 && !discountReason.trim())}><Message text="Apply discount" /></Button></DialogClose>
            </div>
            </DialogContent>
          </Dialog>}
          <Button type="submit" className="min-h-12 w-full" disabled={busy || invalidDiscount || (discountValue > 0 && !discountReason.trim())}><Message text="Take payment" /></Button>
        </form>}
        {hasInvoice && !can(employee, "payment.create") && <p className="text-sm text-muted-foreground"><Message text="No invoice issued yet." /></p>}
      </>}
    </div>
  </section>;

  return <section className={`@container ${fullscreen ? "fixed inset-0 z-40 overflow-auto overscroll-contain bg-background px-4 sm:px-6" : ""}`}>
    <PageHeader title={<Message text="Cashier POS" />} className={`mb-4 ${fullscreen ? "sticky top-0 z-20 bg-background pt-3" : ""}`}>
      {canCreate && <Button disabled={busy} onClick={newTakeaway}><Plus aria-hidden="true" /><Message text="New takeaway" /></Button>}
      {can(employee, "shift.view") && <Button variant="outline" asChild><Link href={financeRoutes.shifts}><Message text="Cashier shifts" /></Link></Button>}
      {hasInvoice && <Button variant="outline" asChild><Link href={invoiceRoute}><Message text="Invoice history" /></Link></Button>}
      <Button type="button" variant="outline" size="icon" aria-label={t("Refresh")} title={t("Refresh")} disabled={busy}
        onClick={() => void run(() => loadTables(page.page, area))}><RefreshCw aria-hidden="true" /></Button>
      <Button type="button" variant="outline" className="w-9 px-0 sm:w-auto sm:px-4"
        aria-label={t(fullscreen ? "Exit fullscreen" : "Fullscreen")} aria-pressed={fullscreen} onClick={() => void toggleFullscreen()}>
        {fullscreen ? <Minimize aria-hidden="true" /> : <Expand aria-hidden="true" />}
        <span className="hidden sm:inline"><Message text={fullscreen ? "Exit fullscreen" : "Fullscreen"} /></span>
      </Button>
    </PageHeader>

    {error && <Alert variant="destructive" className="mb-4" role="alert">{error}</Alert>}
    {!productView && <div className="grid items-start gap-4 pb-4 @min-[57rem]:grid-cols-[minmax(0,1fr)_minmax(19rem,22rem)]">
      <div className={table ? "hidden min-w-0 @min-[57rem]:block" : "min-w-0"}>
        {canTakeaway && <section className="mb-4 rounded-2xl border bg-card p-4">
          <h2 className="font-semibold"><Message text="Active takeaways" /></h2>
          {takeaways.items.length === 0 ? <p className="mt-2 text-sm text-muted-foreground"><Message text="No active takeaways." /></p> :
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {takeaways.items.map(item => <Button key={item.session.id} type="button" variant={selected === -item.session.id ? "secondary" : "outline"}
                className="min-h-11 justify-between" disabled={busy} onClick={() => select(takeawayCard(item))}>
                {item.number}<ReceiptText aria-hidden="true" />
              </Button>)}
            </div>}
          {(takeaways.page > 1 || takeaways.page * takeaways.pageSize < takeaways.total) && <div className="mt-3 flex justify-between gap-2">
            <Button variant="outline" disabled={busy || takeaways.page <= 1} onClick={() => {
              takeawayPage.current = takeaways.page - 1; select(null); void run(() => loadTables(page.page, area));
            }}><Message text="Previous" /></Button>
            <Button variant="outline" disabled={busy || takeaways.page * takeaways.pageSize >= takeaways.total} onClick={() => {
              takeawayPage.current = takeaways.page + 1; select(null); void run(() => loadTables(page.page, area));
            }}><Message text="Next" /></Button>
          </div>}
        </section>}
        <CashierTablePlan page={page} areas={areas} area={area} selected={selected} busy={busy}
          onArea={changeArea} onPage={next => {
            select(null);
            void run(() => loadTables(next, area));
          }} onSelect={select} />
      </div>

      <section id="cashier-table-details" aria-labelledby="cashier-table-title" className={`min-w-0 space-y-4 ${table ? "" : "hidden @min-[57rem]:block"}`}>
        {table ? <>
          <div className="rounded-2xl border bg-card p-4 shadow-xs">
            <Button type="button" variant="ghost" className="-ms-2 mb-2 min-h-10 px-2 @min-[57rem]:hidden"
              disabled={busy} onClick={() => select(null)}>
              <ArrowLeft aria-hidden="true" /><Message text="Tables" />
            </Button>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{roomName}</p>
                <h2 id="cashier-table-title" ref={tableHeading} tabIndex={-1}
                  className="mt-0.5 text-2xl font-bold [overflow-wrap:anywhere] focus:outline-none">
                  {takeaway ? table.number : t("Table {name}", { name: table.number })}
                </h2>
              </div>
              <CashierTableStatus state={table.state} />
            </div>
            {!takeaway && <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
              <Armchair className="size-4 shrink-0" aria-hidden="true" /> {table.seatCapacity} <Message text="seats" />
            </p>}
            {table.displayName !== table.number && <p className="mt-1 text-sm [overflow-wrap:anywhere]">{table.displayName}</p>}
            <div className="mt-4 grid gap-2 empty:hidden">
              {table.state === "AVAILABLE" && can(employee, "table.open") && <Button type="button" className="min-h-11"
                disabled={busy} onClick={() => void run(async () => {
                  const result = await axios.post<SessionResponse>(restaurantApi(`tables/${table.id}/sessions`), {});
                  toast.success(t("Table opened."));
                  if (!canTableQr) setQrSessionId(result.data.id);
                  await loadTables(page.page, area);
                })}><Plus aria-hidden="true" /><Message text="Open table" /></Button>}
              {table.state === "CLEANING" && can(employee, "table.clean") && <Button type="button" className="min-h-11"
                disabled={busy} onClick={() => void run(async () => {
                  await axios.post(restaurantApi(`tables/${table.id}/ready`));
                  toast.success(t("Table marked ready."));
                  await loadTables(page.page, area);
                })}><Check aria-hidden="true" /><Message text="Mark ready" /></Button>}
              {seating?.status === "OPEN" && (canEdit || canCreate) && <Button type="button" className="min-h-11" disabled={busy} onClick={openMenu}>
                <Plus aria-hidden="true" /><Message text="Manual order" />
              </Button>}
              {!takeaway && seating?.status === "OPEN" && !invoice && <>
                {can(employee, "table.transfer") && <Button type="button" variant="outline" disabled={busy} onClick={() => chooseTableTarget("transfer", seating.id)}><Message text="Transfer table" /></Button>}
                {can(employee, "table.merge") && <Button type="button" variant="outline" disabled={busy} onClick={() => chooseTableTarget("merge", seating.id)}><Message text="Merge tables" /></Button>}
              </>}
              {!takeaway && canTableQr && <Button type="button" variant="outline" className="min-h-11" disabled={busy}
                onClick={() => void run(async () => {
                  const { data } = await axios.get<QrInfo>(restaurantApi(`tables/${table.id}/qr`));
                  setQrInfo({ tableId: table.id, info: data });
                })}><QrCode aria-hidden="true" /><Message text="Table QR" /></Button>}
              {!canTableQr && !takeaway && seating?.status === "OPEN" && orderingQrPermissions.some(permission => can(employee, permission)) &&
                <Button type="button" variant="outline" className="min-h-11" disabled={busy}
                  onClick={() => setQrSessionId(seating.id)}>
                  <QrCode aria-hidden="true" /><Message text="Show ordering QR" />
                </Button>}
              {seating && can(employee, "service.view") &&
                <Button variant="ghost" className="min-h-11" asChild><Link href={waiterRoute}><Message text="Waiter" /></Link></Button>}
              {takeaway && seating?.status === "OPEN" && can(employee, "table.close") && orderPage?.total === 0 &&
                <Button variant="outline" disabled={busy} onClick={() => void run(async () => {
                  await axios.post(restaurantApi(`table-sessions/${seating.id}/close`), { cancelled: true });
                  select(null);
                  await loadTables(page.page, area);
                })}><Message text="Cancel takeaway" /></Button>}
            </div>
            {targetPanel && seating?.id === targetPanel.sessionId && <TargetPanel key={targetPanel.kind} kind={targetPanel.kind}
              source={table.number} targets={targetPanel.targets} busy={busy} close={() => setTargetPanel(null)} submit={moveTable} />}
            {seating?.status === "OPEN" && seating.id === qrSessionId &&
              <OrderingQrPanel key={seating.id} sessionId={seating.id} tableNumber={table.number} close={() => setQrSessionId(null)} />}
            {qrInfo?.tableId === table.id && <QrPanel key={qrInfo.tableId} info={qrInfo.info} tableId={qrInfo.tableId} close={() => setQrInfo(null)} />}
          </div>
          {seating?.status === "BILL_REQUESTED" ? <>{checkout}{recentOrders}</> : <>{recentOrders}{checkout}</>}
        </> : <div className="flex min-h-52 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed bg-card p-5 text-center">
          <span className="grid size-12 place-items-center rounded-xl bg-muted text-muted-foreground" aria-hidden="true">
            <Armchair className="size-6" />
          </span>
          <h2 id="cashier-table-title" className="font-semibold"><Message text="Choose a table" /></h2>
        </div>}
      </section>
    </div>}

    {productView && table && <header className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{roomName} · {takeaway ? table.number : t("Table {name}", { name: table.number })}</p>
        <h2 ref={tableHeading} tabIndex={-1} className="text-xl font-bold focus:outline-none"><Message text="Manual order" /></h2>
      </div>
      <Button type="button" variant="outline" className="min-h-11" onClick={() => setShowMenu(false)}>
        <ArrowLeft aria-hidden="true" /><Message text="Table overview" />
      </Button>
    </header>}
    {seating && currentMenu && <div hidden={!productView} className="pb-4">
      <ManualCart favoriteScope={`${employee.id}.${employee.branchId ?? 1}`} key={seating.id} sessionId={seating.id} initial={currentMenu} canCreate={canCreate} canEdit={canEdit} onSaved={orderSaved} />
    </div>}
  </section>;
}
