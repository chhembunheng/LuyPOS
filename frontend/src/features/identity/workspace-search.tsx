"use client";

import axios from "axios";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useMessages } from "@/features/preferences/provider";
import { invoicePage, invoiceRoute, billingApi, restaurantApi } from "@/features/billing/routes";
import type { InvoicePage } from "@/features/billing/types";
import type { DiningPage, DiningTable } from "@/features/dining/types";
import type { OrderPage } from "@/features/ordering/types";
import { diningRoutes, orderRoute, type WorkspaceLink } from "./access";
import { WorkspaceIcon } from "./workspace-icon";
import { orderSearchPath, searchSources, tableSearchPath } from "./workspace-navbar";

type Result = { href: string; label: string; detail: string; iconPath: string };
type ResultGroup = { label: string; items: Result[] };

export function WorkspaceSearch({ links, branchId, mobileOpen }: { links: WorkspaceLink[]; branchId: number; mobileOpen: boolean }) {
  const t = useMessages();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [remote, setRemote] = useState<{ term: string; groups: ResultGroup[]; failed: boolean } | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const term = query.trim().slice(0, 100);
  const sources = searchSources(links);
  const matching = links.filter(({ label, group, submenu }) => [label, t(label), group, group && t(group), submenu, submenu && t(submenu)]
    .some(name => name?.toLowerCase().includes(term.toLowerCase()))).slice(0, 8);
  const searching = Boolean(term && (sources.tables || sources.orders || sources.invoices) && remote?.term !== term);
  const groups = remote?.term === term ? remote.groups : [];

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && ["j", "k"].includes(event.key.toLowerCase()) && !mobileOpen && opener.current) {
        event.preventDefault();
        if (!open) opener.current.click();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [mobileOpen, open]);

  useEffect(() => {
    if (!open || !term || !(sources.tables || sources.orders || sources.invoices)) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const options = { signal: controller.signal, headers: { "X-LuyPOS-Branch": String(branchId) }, params: { search: term } };
      const [table, order, invoice] = await Promise.allSettled([
        sources.tables ? axios.get<DiningPage<DiningTable>>(restaurantApi(diningRoutes.tables.resource), { ...options, params: { ...options.params, pageSize: 6 } }) : null,
        sources.orders ? axios.get<OrderPage>(restaurantApi(orderRoute.resource), options) : null,
        sources.invoices ? axios.get<InvoicePage>(restaurantApi(billingApi.invoices), options) : null,
      ]);
      if (controller.signal.aborted) return;
      setRemote({ term, failed: [table, order, invoice].some(result => result.status === "rejected"), groups: [
        { label: "Tables", items: table.status === "fulfilled" && table.value ? table.value.data.items.slice(0, 6).map(item => ({
          href: tableSearchPath(item.number), label: item.number, detail: [item.displayName, item.areaName].filter(Boolean).join(" · "), iconPath: diningRoutes.tables.page,
        })) : [] },
        { label: "Orders", items: order.status === "fulfilled" && order.value ? order.value.data.items.slice(0, 6).map(item => ({
          href: orderSearchPath(item.number), label: item.number, detail: item.tableNumber, iconPath: orderRoute.page,
        })) : [] },
        { label: "Invoices", items: invoice.status === "fulfilled" && invoice.value ? invoice.value.data.items.slice(0, 6).map(item => ({
          href: invoicePage(item.id), label: item.number, detail: item.tableNumber, iconPath: invoiceRoute,
        })) : [] },
      ] });
    }, 300);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [open, term, branchId, sources.tables, sources.orders, sources.invoices]);

  function navigate(href: string) {
    setOpen(false);
    router.push(href);
  }

  return <Dialog open={open} onOpenChange={next => { if (next) { setQuery(""); setRemote(null); } setOpen(next); }}>
    <DialogTrigger asChild>
      <Button ref={opener} type="button" variant="ghost" aria-label={t("Quick search")} title={t("Quick search")}
        className="size-9 shrink-0 gap-2 px-0 text-muted-foreground 2xl:w-auto 2xl:px-2">
        <Search aria-hidden="true" />
        <span className="hidden 2xl:inline">{t("Quick search")}</span>
      </Button>
    </DialogTrigger>
    <DialogContent className="gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-xl" aria-describedby={undefined}>
      <DialogHeader className="px-5 pt-5 pb-3 text-left"><DialogTitle>{t("Quick search")}</DialogTitle></DialogHeader>
      <Command shouldFilter={false} className="rounded-none">
        <CommandInput value={query} onValueChange={setQuery} maxLength={100} aria-label={t("Search pages, tables, orders and invoices")}
          placeholder={t("Search pages, tables, orders and invoices")} />
        <CommandList className="max-h-[min(60dvh,28rem)] p-2">
          {matching.length > 0 && <CommandGroup heading={t("Pages")}>{matching.map(({ href, label, group, icon }) => <CommandItem key={href} value={href} onSelect={() => navigate(href)} className="cursor-pointer rounded-lg py-2.5">
            <WorkspaceIcon href={href} icon={icon} className="size-4 text-muted-foreground" /><span className="min-w-0 flex-1">{t(label)}</span>
            {group && <span className="text-xs text-muted-foreground">{t(group)}</span>}
          </CommandItem>)}</CommandGroup>}
          {groups.filter(group => group.items.length).map(group => <CommandGroup key={group.label} heading={t(group.label)}>
            {group.items.map(item => <CommandItem key={item.href} value={item.href} onSelect={() => navigate(item.href)} className="cursor-pointer rounded-lg py-2.5">
              <WorkspaceIcon href={item.iconPath} className="size-4 text-muted-foreground" /><span className="font-medium">{item.label}</span><span className="min-w-0 flex-1 truncate text-right text-xs text-muted-foreground">{item.detail}</span>
            </CommandItem>)}
          </CommandGroup>)}
          {searching && <p className="px-3 py-3 text-xs text-muted-foreground" role="status">{t("Searching records…")}</p>}
          {remote?.term === term && remote.failed && <p className="px-3 py-3 text-xs text-muted-foreground">{t("Some search results are unavailable.")}</p>}
          {!searching && !matching.length && !groups.some(group => group.items.length) && <p className="px-3 py-6 text-center text-sm text-muted-foreground">{t("No matching results.")}</p>}
        </CommandList>
      </Command>
    </DialogContent>
  </Dialog>;
}
