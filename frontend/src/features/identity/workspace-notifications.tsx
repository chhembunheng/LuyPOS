"use client";

import axios from "axios";
import { Bell, ClipboardList, RefreshCw, BellRing } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useMessages } from "@/features/preferences/provider";
import { restaurantApi, waiterRoute } from "@/features/billing/routes";
import { orderRoute } from "./access";
import type { Order, OrderPage } from "@/features/ordering/types";
import { preparationTickets, serviceLabels, type PreparationQueue, type RequestEntry } from "@/features/fulfillment/types";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";
import { orderSearchPath, pendingServiceCount, waitingMinutes } from "./workspace-navbar";

export function WorkspaceNotifications({ orders, service, kitchen, bar, branchId, onCounts }: {
  orders: boolean; service: boolean; kitchen: boolean; bar: boolean; branchId: number; onCounts: (counts: Record<string, number>) => void;
}) {
  const t = useMessages();
  const [counts, setCounts] = useState<{ orders: number | null; service: number | null; kitchen: number | null; bar: number | null }>({ orders: null, service: null, kitchen: null, bar: null });
  const [pendingOrders, setPendingOrders] = useState<Order[]>([]);
  const [pendingRequests, setPendingRequests] = useState<RequestEntry[]>([]);
  const [now, setNow] = useState(0);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const request = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setRefreshing(true);
    const options = { signal: controller.signal, headers: { "X-LuyPOS-Branch": String(branchId) } };
    const [orderResult, serviceResult, kitchenResult, barResult] = await Promise.allSettled([
      orders ? axios.get<OrderPage>(restaurantApi(orderRoute.resource) + "?status=PENDING", options) : null,
      service ? axios.get<RequestEntry[]>(restaurantApi("service-requests"), options) : null,
      kitchen ? axios.get<PreparationQueue>(restaurantApi("preparation/kitchen"), options) : null,
      bar ? axios.get<PreparationQueue>(restaurantApi("preparation/bar"), options) : null,
    ]);
    if (controller.signal.aborted) return;
    request.current = null;
    const nextCounts = {
      orders: orderResult.status === "fulfilled" && orderResult.value ? orderResult.value.data.total : null,
      service: serviceResult.status === "fulfilled" && serviceResult.value ? pendingServiceCount(serviceResult.value.data) : null,
      kitchen: kitchenResult.status === "fulfilled" && kitchenResult.value ? preparationTickets(kitchenResult.value.data.items, "", Date.now()).filter(ticket => ticket.status !== "READY").length : null,
      bar: barResult.status === "fulfilled" && barResult.value ? preparationTickets(barResult.value.data.items, "", Date.now()).filter(ticket => ticket.status !== "READY").length : null,
    };
    setCounts(nextCounts);
    onCounts({ [orderRoute.page]: nextCounts.orders ?? 0, [waiterRoute]: nextCounts.service ?? 0, "/kitchen": nextCounts.kitchen ?? 0, "/bar": nextCounts.bar ?? 0 });
    setPendingOrders(orderResult.status === "fulfilled" && orderResult.value ? orderResult.value.data.items : []);
    setPendingRequests(serviceResult.status === "fulfilled" && serviceResult.value ? serviceResult.value.data.filter(item => item.status === "PENDING") : []);
    setNow(Date.now());
    setFailed([orderResult, serviceResult, kitchenResult, barResult].some(result => result.status === "rejected"));
    setRefreshing(false);
  }, [orders, service, kitchen, bar, branchId, onCounts]);

  useWorkspaceUpdates("staff", () => void refresh());
  useEffect(() => {
    const timer = window.setInterval(() => void refresh(), 15000);
    const onFocus = () => void refresh();
    const initial = window.setTimeout(onFocus, 0);
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      request.current?.abort();
      request.current = null;
    };
  }, [refresh]);

  const total = (orders ? counts.orders ?? 0 : 0) + (service ? counts.service ?? 0 : 0) + (kitchen ? counts.kitchen ?? 0 : 0) + (bar ? counts.bar ?? 0 : 0);
  const rows = [
    ...(orders ? [{ label: "Pending orders", count: counts.orders, href: orderRoute.page + "?status=PENDING", Icon: ClipboardList }] : []),
    ...(service ? [{ label: "Customer service requests", count: counts.service, href: waiterRoute, Icon: BellRing }] : []),
    ...(kitchen ? [{ label: "Kitchen", count: counts.kitchen, href: "/kitchen", Icon: ClipboardList }] : []),
    ...(bar ? [{ label: "Bar", count: counts.bar, href: "/bar", Icon: ClipboardList }] : []),
  ];

  const details = [
    ...(orders ? pendingOrders.map(item => ({ key: "order-" + item.id, label: t("Order {number}", { number: item.number }),
      table: item.tableNumber, createdAt: item.createdAt, href: orderSearchPath(item.number), Icon: ClipboardList })) : []),
    ...(service ? pendingRequests.map(item => ({ key: "service-" + item.id, label: t(serviceLabels[item.kind] ?? item.kind),
      table: item.tableNumber, createdAt: item.createdAt, href: waiterRoute + "#service-request-" + item.id, Icon: BellRing })) : []),
  ].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)).slice(0, 8);
  return <DropdownMenu onOpenChange={open => { if (open) void refresh(); }}>
    <DropdownMenuTrigger asChild>
      <Button type="button" size="icon" variant="ghost" title={t("Notifications")}
        aria-label={total ? t("Notifications ({count})", { count: total }) : t("Notifications")} className="relative size-9 shrink-0">
        <Bell aria-hidden="true" className="size-[19px]" />
        {total > 0 && <span className="absolute -top-0.5 -right-1 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground ring-2 ring-card" aria-hidden="true">{total > 99 ? "99+" : total}</span>}
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-[min(23rem,calc(100vw-1rem))] max-h-[var(--radix-dropdown-menu-content-available-height)] rounded-xl p-2">
      <DropdownMenuLabel className="flex items-center justify-between px-2 py-2 text-base">
        {t("Notifications")}
        <button type="button" title={t("Refresh")} aria-label={t("Refresh")} disabled={refreshing} onClick={() => void refresh()} className="rounded p-1 text-muted-foreground hover:bg-muted">
          <RefreshCw className={refreshing ? "size-4 animate-spin" : "size-4"} />
        </button>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      {rows.map(({ label, count, href, Icon }) => <DropdownMenuItem key={href} asChild className="min-h-12 cursor-pointer rounded-lg">
        <Link href={href}><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted"><Icon /></span>
          <span className="flex-1">{t(label)}</span><span className="rounded-full bg-muted px-2 py-1 text-xs font-semibold">{count ?? "—"}</span>
        </Link>
      </DropdownMenuItem>)}
      {details.length > 0 && <>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs text-muted-foreground">{t("Waiting for action")}</DropdownMenuLabel>
        {details.map(({ key, label, table, createdAt, href, Icon }) => <DropdownMenuItem key={key} asChild className="min-h-14 cursor-pointer rounded-lg">
          <Link href={href}>
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Icon /></span>
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{label}</span><span className="block truncate text-xs text-muted-foreground">{t("Table")} {table}</span></span>
            <span className="shrink-0 rounded-md bg-muted px-2 py-1 text-xs font-medium tabular-nums">{t("{count} min ago", { count: waitingMinutes(createdAt, now) })}</span>
          </Link>
        </DropdownMenuItem>)}
      </>}
      {failed ? <p className="px-2 py-3 text-xs text-muted-foreground">{t("Some notifications are unavailable.")}</p> :
        !refreshing && rows.every(row => row.count === 0) && <p className="px-2 py-3 text-xs text-muted-foreground">{t("All caught up")}</p>}
    </DropdownMenuContent>
  </DropdownMenu>;
}
