"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Message } from "@/features/preferences/provider";
import { History, SlidersHorizontal } from "lucide-react";
import { RowActions } from "@/components/row-actions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { FieldSelect, SelectOption } from "@/components/field-select";
import type { ColumnDef } from "@tanstack/react-table";
import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState, type FormEvent } from "react";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { DataTable, type DataFetchParams } from "@/components/data-table/data-table";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { money } from "@/features/billing/display";
import { restaurantApi } from "@/features/billing/routes";
import { can, type EmployeeSession } from "@/features/identity/access";
import { getApiErrorMessage } from "@/lib/api-error";
import { fetchPagedResource, toDataFetchResult } from "@/lib/data-table-adapter";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";
import { InventoryNav, inputClass } from "./navigation";
import { inventoryRoutes, movementPage } from "./routes";
import type { StockPage, StockRow } from "./types";

export function StockScreen({ employee, result, query }: { employee: EmployeeSession; result: StockPage; query: string }) {
  const router = useRouter();
  const params = useMemo(() => new URLSearchParams(query), [query]);
  const [selected, setSelected] = useState<StockRow | null>(null);
  const [success, setSuccess] = useState("");
  const [lowStock, setLowStock] = useState(params.get("lowStock") === "true");
  const [includeInactive, setIncludeInactive] = useState(params.get("includeInactive") === "true");
  const [mutationVersion, setMutationVersion] = useState(0);
  const canCost = result.trackedValue !== null;
  const canManage = can(employee, "inventory.manage");

  useWorkspaceUpdates("staff", () => {
    setMutationVersion((v) => v + 1);
    router.refresh();
  });

  const updateFilterUrl = (nextLowStock: boolean, nextIncludeInactive: boolean) => {
    const url = new URL(window.location.href);
    if (nextLowStock) url.searchParams.set("lowStock", "true");
    else url.searchParams.delete("lowStock");
    if (nextIncludeInactive) url.searchParams.set("includeInactive", "true");
    else url.searchParams.delete("includeInactive");
    url.searchParams.set("page", "1");
    window.history.replaceState(window.history.state, "", `${inventoryRoutes.stock}${url.search}`);
  };

  const initialData = useMemo(
    () => toDataFetchResult(result, result.pageSize || 24),
    [result],
  );

  const fetchDataFn = useCallback(
    (fetchParams: DataFetchParams) =>
      fetchPagedResource<StockRow>(restaurantApi("inventory"), fetchParams, {
        extraParams: {
          lowStock: lowStock ? "true" : undefined,
          includeInactive: includeInactive ? "true" : undefined,
        },
        fallbackPageSize: result.pageSize || 24,
      }),
    [lowStock, includeInactive, result.pageSize],
  );

  const getColumns = useCallback((): ColumnDef<StockRow, unknown>[] => {
    const cols: ColumnDef<StockRow, unknown>[] = [
      {
        accessorKey: "name",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Product" />,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5 font-medium">
                <span>
                  {item.name}
                  {item.nameKh && <span className="ms-2" lang="km">{item.nameKh}</span>}
                </span>
                {item.lowStock && <Badge variant="warning"><Message text="Low stock" /></Badge>}
                {!item.isActive && <Badge variant="secondary"><Message text="Inactive" /></Badge>}
              </div>
              <small className="block font-mono text-xs text-muted-foreground">{item.sku}</small>
            </div>
          );
        },
        size: 260,
      },
      {
        accessorKey: "quantityOnHand",
        header: ({ column }) => <DataTableColumnHeader column={column} title="On hand" />,
        size: 110,
      },
      {
        accessorKey: "reserved",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Reserved" />,
        size: 110,
      },
      {
        accessorKey: "available",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Available" />,
        size: 110,
      },
      {
        accessorKey: "reorderLevel",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Reorder at" />,
        size: 120,
      },
    ];
    if (canCost) {
      cols.push(
        {
          accessorKey: "unitCost",
          header: ({ column }) => <DataTableColumnHeader column={column} title="Unit cost" />,
          cell: ({ row }) =>
            row.original.unitCost === null || row.original.unitCost === 0
              ? "—"
              : money(row.original.unitCost, result.currency),
          size: 120,
        },
        {
          accessorKey: "value",
          header: ({ column }) => <DataTableColumnHeader column={column} title="Value" />,
          cell: ({ row }) =>
            row.original.value === null ? "—" : money(row.original.value, result.currency),
          size: 130,
        },
      );
    }
    cols.push({
      id: "actions",
      header: () => <div className="text-right"><Message text="Actions" /></div>,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <RowActions name={row.original.name}>
            <DropdownMenuItem asChild><Link href={movementPage(row.original.id)}><History aria-hidden="true" /> <Message text="History" /></Link></DropdownMenuItem>
            {canManage && <DropdownMenuItem onSelect={() => { setSuccess(""); setSelected(row.original); }}>
              <SlidersHorizontal aria-hidden="true" /> <Message text="Adjust stock" />
            </DropdownMenuItem>}
          </RowActions>
        </div>
      ),
      enableSorting: false,
      enableHiding: false,
      size: 84,
    });
    return cols;
  }, [canCost, canManage, result.currency]);

  const exportConfig = useMemo(() => ({
    entityName: "inventory-stock",
    columnMapping: {
      name: "Product",
      sku: "SKU",
      quantityOnHand: "On Hand",
      reserved: "Reserved",
      available: "Available",
      reorderLevel: "Reorder At",
      ...(canCost ? { unitCost: "Unit Cost", value: "Value" } : {}),
      status: "Status",
    },
    columnWidths: [
      { wch: 28 },
      { wch: 16 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      ...(canCost ? [{ wch: 14 }, { wch: 14 }] : []),
      { wch: 14 },
    ],
    headers: [
      "name",
      "sku",
      "quantityOnHand",
      "reserved",
      "available",
      "reorderLevel",
      ...(canCost ? ["unitCost", "value"] : []),
      "status",
    ],
    transformFunction: (row: StockRow) => ({
      name: row.name,
      sku: row.sku,
      quantityOnHand: row.quantityOnHand,
      reserved: row.reserved,
      available: row.available,
      reorderLevel: row.reorderLevel,
      ...(canCost ? { unitCost: row.unitCost ?? "", value: row.value ?? "" } : {}),
      status: !row.isActive ? "Inactive" : row.lowStock ? "Low stock" : "Healthy",
    }),
    enableCsv: true,
    enableExcel: true,
  }), [canCost]);

  return <section className="max-w-7xl space-y-4">
    <h1 className="text-3xl font-semibold"><Message text="Inventory" /></h1>
    <InventoryNav employee={employee} current={inventoryRoutes.stock} />
    <div className="flex flex-wrap gap-3">
      <Link className="rounded-lg border bg-card px-4 py-3 hover:border-ring" href={`${inventoryRoutes.stock}?lowStock=true`}>
        <span className="block text-sm text-muted-foreground"><Message text="At or below reorder level" /></span>
        <strong className="text-xl">{result.lowStockCount} <Message text="products" /></strong>
      </Link>
      {canCost && <div className="rounded-lg border bg-card px-4 py-3">
        <span className="block text-sm text-muted-foreground"><Message text="Tracked stock value" /></span>
        <strong className="text-xl">{money(result.trackedValue!, result.currency)}</strong>
        {!!result.uncostedCount && <p className="text-sm">{result.uncostedCount} <Message text="stocked products have no known cost." /></p>}
      </div>}
    </div>
    {success && <Alert variant="success" role="status">{success}</Alert>}
    <div className="flex flex-wrap items-center gap-4">
      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={lowStock}
          onCheckedChange={checkedValue => {
            const next = (checkedValue === true);
            setLowStock(next);
            updateFilterUrl(next, includeInactive);
          }}
        />
        <Message text="Low stock only" />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={includeInactive}
          onCheckedChange={checkedValue => {
            const next = (checkedValue === true);
            setIncludeInactive(next);
            updateFilterUrl(lowStock, next);
          }}
        />
        <Message text="Include inactive" />
      </label>
    </div>
    {selected && <AdjustmentForm key={selected.id} product={result.items.find(item => item.id === selected.id) ?? selected}
      onClose={() => setSelected(null)} onSaved={() => {
        setSuccess(`Stock movement recorded for ${selected.name}.`);
        setSelected(null);
        setMutationVersion((v) => v + 1);
        router.refresh();
      }} />}
    <DataTable<StockRow, unknown>
      getColumns={getColumns}
      fetchDataFn={fetchDataFn}
      exportConfig={exportConfig}
      idField="id"
      initialData={initialData}
      initialPage={result.page}
      initialPageSize={result.pageSize || 24}
      initialSearch={params.get("search") ?? ""}
      refreshKey={`${mutationVersion}:${lowStock}:${includeInactive}`}
      pageSizeOptions={[10, 24, 50, 100]}
      config={{
        columnResizingTableId: "luypos-inventory-stock",
        enableRowSelection: false,
        enableDateFilter: false,
        enableKeyboardNavigation: true,
        manualSorting: false,
        defaultPageSize: result.pageSize || 24,
        searchPlaceholder: "Search product or SKU...",
      }}
    />
  </section>;
}

function AdjustmentForm({ product, onClose, onSaved }: { product: StockRow; onClose: () => void; onSaved: () => void }) {
  const [kind, setKind] = useState("STOCK_IN");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const attempt = useRef<{ details: string; key: string } | null>(null);
  const [uncertain, setUncertain] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const amount = Number(quantity);
    const change = kind === "STOCK_IN" || kind === "COUNT_CHANGE" ? amount : -amount;
    const payload = { productId: product.id, kind: kind === "DAMAGE" || kind === "EXPIRED" ? kind : "ADJUSTMENT",
      quantityChange: change, reason };
    const details = JSON.stringify(payload);
    if (attempt.current?.details !== details) attempt.current = { details, key: crypto.randomUUID() };
    try {
      await axios.post(restaurantApi("inventory/adjustments"), { ...payload, requestKey: attempt.current.key }, { timeout: 15000 });
      onSaved();
    } catch (failure) {
      const status = axios.isAxiosError(failure) ? failure.response?.status : undefined;
      setUncertain(status === undefined || status >= 500 || status === 408);
      setError(getApiErrorMessage(failure, "The stock change could not be confirmed. Retry the same adjustment to recover its result."));
    } finally { setBusy(false); }
  }

  return <form className="grid gap-3 rounded-lg border border-warning-border bg-card p-4" onSubmit={submit}>
    <div><h2 className="font-semibold"><Message text="Adjust" /> {product.name}</h2>
      <p className="text-sm text-muted-foreground">{product.quantityOnHand} <Message text="on hand ·" /> {product.reserved} <Message text="reserved" /></p></div>
    {error && <Alert variant="destructive" role="alert">{error}</Alert>}
    <fieldset disabled={busy || uncertain} className="grid gap-3 md:grid-cols-3">
      <label className="grid gap-1 text-sm"><Message text="Movement" />
        <FieldSelect value={kind} onValueChange={selectedValue => setKind(selectedValue)}>
          <SelectOption value="STOCK_IN"><Message text="Stock in" /></SelectOption><SelectOption value="STOCK_OUT"><Message text="Stock out" /></SelectOption>
          <SelectOption value="COUNT_CHANGE"><Message text="Count adjustment (+ or −)" /></SelectOption><SelectOption value="DAMAGE"><Message text="Damage" /></SelectOption><SelectOption value="EXPIRED"><Message text="Expired" /></SelectOption>
        </FieldSelect></label>
      <label className="grid gap-1 text-sm"><Message text="Quantity" /><input type="number" className={inputClass} required
        min={kind === "COUNT_CHANGE" ? -2147483647 : 1} max={2147483647} step={1} value={quantity}
        onChange={event => setQuantity(event.target.value)} /></label>
      <label className="grid gap-1 text-sm"><Message text="Reason" /><input className={inputClass} maxLength={300} required value={reason} onChange={event => setReason(event.target.value)} /></label>
    </fieldset>
    <div className="flex gap-2">
      <Button type="submit" disabled={busy || Number(quantity) === 0 || !reason.trim()}>{uncertain ? "Retry adjustment" : "Record adjustment"}</Button>
      <Button type="button" disabled={busy || uncertain} variant="outline" onClick={onClose}><Message text="Cancel" /></Button>
    </div>
  </form>;
}

