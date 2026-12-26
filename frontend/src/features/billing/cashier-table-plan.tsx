"use client";

import { Armchair, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AreaOption, DiningPage, DiningTable, TableState } from "@/features/dining/types";
import { localized } from "@/features/ordering/guest-ui";
import { Message, useMessages, usePreferences } from "@/features/preferences/provider";

const tableStates: Record<TableState, { label: string; tone: string; fill: string; border: string }> = {
  AVAILABLE: { label: "Available", tone: "text-success", fill: "bg-success-surface", border: "border-success-border" },
  OCCUPIED: { label: "Occupied", tone: "text-info", fill: "bg-info-surface", border: "border-info-border" },
  BILL_REQUESTED: { label: "Bill requested", tone: "text-warning", fill: "bg-warning-surface", border: "border-warning-border" },
  CLEANING: { label: "Cleaning", tone: "text-muted-foreground", fill: "bg-muted", border: "border-border" },
  OUT_OF_SERVICE: { label: "Out of service", tone: "text-error", fill: "bg-error-surface", border: "border-error-border" },
};

export function CashierTableStatus({ state }: { state: TableState }) {
  const { label, tone, fill } = tableStates[state];
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-tight ${tone} ${fill}`}>
    <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
    <Message text={label} />
  </span>;
}

export function CashierTablePlan({ page, areas, area, selected, busy, onArea, onPage, onSelect }: {
  page: DiningPage<DiningTable>; areas: AreaOption[]; area: string; selected: number | null; busy: boolean;
  onArea: (area: string) => void; onPage: (page: number) => void; onSelect: (table: DiningTable) => void;
}) {
  const t = useMessages();
  const { locale } = usePreferences();
  const areaNames = new Map(areas.map(item => [item.id, localized(locale, item.name, item.nameKh)]));
  const rooms = new Map<number, DiningTable[]>();
  for (const table of page.items) {
    const group = rooms.get(table.diningAreaId);
    if (group) group.push(table);
    else rooms.set(table.diningAreaId, [table]);
  }

  return <section aria-labelledby="cashier-table-plan" className="min-w-0 overflow-hidden rounded-2xl border bg-card shadow-xs">
    <div className="border-b px-4 pt-4 sm:px-5 sm:pt-5">
      <h2 id="cashier-table-plan" className="text-lg font-bold"><Message text="Tables" /></h2>
      <div role="group" aria-label={t("Dining area")} className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pt-1 pb-3 [scrollbar-width:thin] [scrollbar-color:var(--input)_transparent]">
        {[{ id: "", name: t("All dining areas") }, ...areas.map(item => ({
          id: String(item.id), name: areaNames.get(item.id) ?? item.name,
        }))].map(item => (
          <Button key={item.id} type="button" variant={area === item.id ? "secondary" : "outline"}
            className="min-h-11 shrink-0 rounded-full px-4" disabled={busy} aria-pressed={area === item.id}
            onClick={() => { if (area !== item.id) onArea(item.id); }}>
            {item.name}
          </Button>
        ))}
      </div>
    </div>

    <div className="space-y-5 bg-muted/35 p-3 sm:p-5">
      {rooms.size === 0 && <p className="rounded-xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
        <Message text="No tables in this area." />
      </p>}
      {[...rooms.entries()].map(([roomId, tables]) => (
        <section key={roomId} aria-labelledby={`cashier-room-${roomId}`}>
          <h3 id={`cashier-room-${roomId}`} className="mb-2.5 text-sm font-semibold">
            {areaNames.get(roomId) ?? tables[0].areaName}
          </h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8.1rem),1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] sm:gap-3">
            {tables.map(table => (
              <TableTile key={table.id} table={table} selected={table.id === selected} busy={busy} onSelect={onSelect} />
            ))}
          </div>
        </section>
      ))}
    </div>

    {(page.page > 1 || page.page * page.pageSize < page.total) &&
      <nav className="flex items-center justify-between gap-2 border-t p-3 sm:px-5" aria-label={t("Table pages")}>
        <Button type="button" variant="outline" disabled={busy || page.page <= 1} onClick={() => onPage(page.page - 1)}>
          <ChevronLeft aria-hidden="true" /><Message text="Previous" />
        </Button>
        <span className="text-sm text-muted-foreground tabular-nums"><Message text="Page" /> {page.page}</span>
        <Button type="button" variant="outline" disabled={busy || page.page * page.pageSize >= page.total}
          onClick={() => onPage(page.page + 1)}>
          <Message text="Next" /><ChevronRight aria-hidden="true" />
        </Button>
      </nav>}
  </section>;
}

function TableTile({ table, selected, busy, onSelect }: {
  table: DiningTable; selected: boolean; busy: boolean; onSelect: (table: DiningTable) => void;
}) {
  const t = useMessages();
  const { label, tone, border, fill } = tableStates[table.state];
  const name = t("Table {name}", { name: table.number });
  const seats = `${table.seatCapacity} ${t("seats")}`;
  const seatShape = "h-2.5 w-4 rounded-t-md border border-current bg-current opacity-25";
  const chairs = Math.min(table.seatCapacity, 8);

  return <button type="button" disabled={busy} aria-pressed={selected} aria-controls="cashier-table-details"
    aria-label={`${name}, ${t(label)}, ${seats}`}
    className={`flex min-h-40 min-w-0 flex-col items-center gap-2 rounded-xl border bg-card px-2.5 py-3 text-center shadow-xs transition-colors
      focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait
      ${selected ? "border-ring ring-2 ring-ring/30" : "border-border enabled:hover:border-ring enabled:hover:bg-accent/30"}`}
    onClick={() => onSelect(table)}>
    <div aria-hidden="true" className={`grid w-full max-w-28 justify-items-center gap-0.5 ${tone}`}>
      <div className="flex h-2.5 gap-1.5">
        {Array.from({ length: Math.ceil(chairs / 2) }, (_, index) => <span key={index} className={seatShape} />)}
      </div>
      <div className={`grid min-h-14 w-full place-items-center border px-2 py-1 ${border} ${fill} ${chairs <= 2 ? "max-w-19 rounded-full" : "rounded-xl"}`}>
        <span className="line-clamp-2 max-w-full text-lg font-bold leading-tight tabular-nums [overflow-wrap:anywhere]">{table.number}</span>
      </div>
      <div className="flex h-2.5 gap-1.5">
        {Array.from({ length: Math.floor(chairs / 2) }, (_, index) => <span key={index} className={`${seatShape} rotate-180`} />)}
      </div>
    </div>
    {table.displayName !== table.number && <span className="line-clamp-1 max-w-full text-xs font-medium text-muted-foreground">{table.displayName}</span>}
    <CashierTableStatus state={table.state} />
    <span className="mt-auto inline-flex items-center gap-1 text-xs text-muted-foreground">
      <Armchair aria-hidden="true" className="size-3.5" /> {seats}
    </span>
  </button>;
}
