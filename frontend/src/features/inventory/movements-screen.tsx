"use client";

import { PageHeader } from "@/components/page-header";
import { Message, useMessages } from "@/features/preferences/provider";
import { FieldSelect, SelectOption } from "@/components/field-select";
import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { DataTable, type DataFetchParams } from "@/components/data-table/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { readable, receiptDate } from "@/features/billing/display";
import { restaurantApi } from "@/features/billing/routes";
import { can, type EmployeeSession } from "@/features/identity/access";
import { fetchPagedResource, toDataFetchResult } from "@/lib/data-table-adapter";
import { InventoryNav } from "./navigation";
import { inventoryRoutes, purchasePage } from "./routes";
import type { Movement, Page } from "./types";

const kinds = ["OPENING", "PURCHASE", "SALE", "RETURN", "ADJUSTMENT", "DAMAGE", "EXPIRED"];

export function MovementsScreen({
  employee,
  result,
  query,
}: {
  employee: EmployeeSession;
  result: Page<Movement>;
  query: string;
}) {
  const t = useMessages();
  const initialParams = useMemo(() => new URLSearchParams(query), [query]);
  const [kind, setKind] = useState(initialParams.get("kind") ?? "");
  const productId = initialParams.get("productId") ?? "";

  const initialData = useMemo(
    () => toDataFetchResult(result, result.pageSize || 24),
    [result],
  );

  const fetchDataFn = useCallback(
    (params: DataFetchParams) =>
      fetchPagedResource<Movement>(restaurantApi("inventory/movements"), params, {
        extraParams: {
          kind: kind || undefined,
          productId: productId || undefined,
        },
        fallbackPageSize: result.pageSize || 24,
        dateField: (row) => row.createdAt,
      }),
    [kind, productId, result.pageSize],
  );

  const canViewPurchase = can(employee, "purchase.view");

  const getColumns = useCallback((): ColumnDef<Movement, unknown>[] => [
    {
      accessorKey: "createdAt",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Date" />,
      cell: ({ row }) => <span className="whitespace-nowrap">{receiptDate(row.original.createdAt)}</span>,
      size: 165,
    },
    {
      accessorKey: "productName",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Product" />,
      cell: ({ row }) => (
        <div>
          <span className="font-medium">{row.original.productName}</span>
          <small className="block font-mono text-xs text-muted-foreground">{row.original.sku}</small>
        </div>
      ),
      size: 220,
    },
    {
      accessorKey: "kind",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Movement" />,
      cell: ({ row }) => <Badge variant="secondary">{readable(row.original.kind)}</Badge>,
      size: 130,
    },
    {
      accessorKey: "quantityChange",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Change" />,
      cell: ({ row }) => (
        <span className={row.original.quantityChange < 0 ? "font-semibold text-error" : "font-semibold text-success"}>
          {row.original.quantityChange > 0 ? "+" : ""}{row.original.quantityChange}
        </span>
      ),
      size: 100,
    },
    {
      accessorKey: "balanceAfter",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Balance" />,
      size: 100,
    },
    {
      id: "reference",
      accessorFn: (row) =>
        row.purchaseId ? `Purchase #${row.purchaseId}` : row.orderId ? `Order #${row.orderId}` : "—",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Reference" />,
      cell: ({ row }) => {
        const item = row.original;
        if (item.purchaseId) {
          return canViewPurchase ? (
            <Link href={purchasePage(item.purchaseId)} className="underline">
              Purchase #{item.purchaseId}
            </Link>
          ) : (
            `Purchase #${item.purchaseId}`
          );
        }
        return item.orderId ? `Order #${item.orderId}` : "—";
      },
      size: 140,
    },
    {
      id: "employee",
      accessorFn: (row) => row.employee ?? "Migration",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Employee" />,
      cell: ({ row }) => row.original.employee ?? "Migration",
      size: 140,
    },
    {
      accessorKey: "reason",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Reason" />,
      cell: ({ row }) => row.original.reason ?? "—",
      size: 200,
    },
  ], [canViewPurchase]);

  const exportConfig = useMemo(() => ({
    entityName: "stock-movements",
    columnMapping: {
      createdAt: "Date",
      productName: "Product",
      sku: "SKU",
      kind: "Movement",
      quantityChange: "Change",
      balanceAfter: "Balance",
      reference: "Reference",
      employee: "Employee",
      reason: "Reason",
    },
    columnWidths: [
      { wch: 20 },
      { wch: 24 },
      { wch: 14 },
      { wch: 14 },
      { wch: 10 },
      { wch: 10 },
      { wch: 16 },
      { wch: 16 },
      { wch: 24 },
    ],
    headers: ["createdAt", "productName", "sku", "kind", "quantityChange", "balanceAfter", "reference", "employee", "reason"],
    transformFunction: (row: Movement) => ({
      createdAt: receiptDate(row.createdAt),
      productName: row.productName,
      sku: row.sku,
      kind: readable(row.kind),
      quantityChange: row.quantityChange,
      balanceAfter: row.balanceAfter,
      reference: row.purchaseId ? `Purchase #${row.purchaseId}` : row.orderId ? `Order #${row.orderId}` : "",
      employee: row.employee ?? "Migration",
      reason: row.reason ?? "",
    }),
    enableCsv: true,
    enableExcel: true,
  }), []);

  return (
    <section className="max-w-7xl space-y-4">
      <PageHeader title={<Message text="Stock movements" />} />
      <InventoryNav employee={employee} current={inventoryRoutes.movements} />
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm font-medium">
          <Message text="Movement type" />
          <FieldSelect
            aria-label={t("Movement type")}
            value={kind}
            onValueChange={selectedValue => {
              const next = selectedValue;
              setKind(next);
              const url = new URL(window.location.href);
              if (next) url.searchParams.set("kind", next);
              else url.searchParams.delete("kind");
              url.searchParams.set("page", "1");
              window.history.replaceState(window.history.state, "", `${inventoryRoutes.movements}${url.search}`);
            }}
          >
            <SelectOption value=""><Message text="All movement types" /></SelectOption>
            {kinds.map((k) => (
              <SelectOption key={k} value={k}>
                {readable(k)}
              </SelectOption>
            ))}
          </FieldSelect>
        </label>
        {(kind || productId) && (
          <Button variant="outline" asChild>
            <Link href={inventoryRoutes.movements}><Message text="Clear filters" /></Link>
          </Button>
        )}
      </div>
      <DataTable<Movement, unknown>
        getColumns={getColumns}
        fetchDataFn={fetchDataFn}
        exportConfig={exportConfig}
        idField="id"
        initialData={initialData}
        initialPage={result.page}
        initialPageSize={result.pageSize || 24}
        initialSearch={initialParams.get("search") ?? ""}
        refreshKey={`${kind}:${productId}`}
        pageSizeOptions={[10, 24, 50, 100]}
        config={{
          columnResizingTableId: "luypos-inventory-movements",
          enableRowSelection: false,
          enableDateFilter: true,
          enableKeyboardNavigation: true,
          manualSorting: false,
          defaultPageSize: result.pageSize || 24,
          searchPlaceholder: "Search product or SKU...",
        }}
      />
    </section>
  );
}
