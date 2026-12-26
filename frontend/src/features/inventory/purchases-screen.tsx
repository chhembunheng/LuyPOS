"use client";

import { displayDate } from "@/lib/dates";

import { Message, useMessages } from "@/features/preferences/provider";
import { FieldSelect, SelectOption } from "@/components/field-select";
import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { DataTable, type DataFetchParams } from "@/components/data-table/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { money, readable, receiptDate } from "@/features/billing/display";
import { restaurantApi } from "@/features/billing/routes";
import { can, type EmployeeSession } from "@/features/identity/access";
import { fetchPagedResource, toDataFetchResult } from "@/lib/data-table-adapter";
import { InventoryNav } from "./navigation";
import { inventoryRoutes, purchasePage } from "./routes";
import type { Page, PurchaseHeader } from "./types";

export function PurchasesScreen({
  employee,
  result,
  query,
}: {
  employee: EmployeeSession;
  result: Page<PurchaseHeader>;
  query: string;
}) {
  const t = useMessages();
  const router = useRouter();
  const initialParams = useMemo(() => new URLSearchParams(query), [query]);
  const [status, setStatus] = useState(initialParams.get("status") ?? "");

  const initialData = useMemo(
    () => toDataFetchResult(result, result.pageSize || 24),
    [result],
  );

  const fetchDataFn = useCallback(
    (params: DataFetchParams) =>
      fetchPagedResource<PurchaseHeader>(restaurantApi("purchases"), params, {
        extraParams: { status: status || undefined },
        fallbackPageSize: result.pageSize || 24,
        dateField: (row) => row.purchaseDate,
      }),
    [status, result.pageSize],
  );

  const getColumns = useCallback((): ColumnDef<PurchaseHeader, unknown>[] => [
    {
      accessorKey: "number",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Purchase" />,
      cell: ({ row }) => (
        <Link className="font-medium underline underline-offset-2" href={purchasePage(row.original.id)}>
          {row.original.number}
        </Link>
      ),
      size: 140,
    },
    {
      accessorKey: "supplierName",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Supplier" />,
      size: 200,
    },
    {
      accessorKey: "reference",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Reference" />,
      cell: ({ row }) => row.original.reference ?? "—",
      size: 150,
    },
    {
      accessorKey: "purchaseDate",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Purchase date" />,
      cell: ({ row }) => displayDate(row.original.purchaseDate),
      size: 140,
    },
    {
      accessorKey: "status",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
      cell: ({ row }) => {
        const s = row.original.status;
        const variant = s === "RECEIVED" ? "success" : s === "CANCELLED" ? "destructive" : "warning";
        return <Badge variant={variant}>{readable(s)}</Badge>;
      },
      size: 120,
    },
    {
      accessorKey: "total",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Total" />,
      cell: ({ row }) => money(row.original.total, row.original.currency),
      size: 130,
    },
    {
      accessorKey: "receivedAt",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Received" />,
      cell: ({ row }) => (row.original.receivedAt ? receiptDate(row.original.receivedAt) : "—"),
      size: 170,
    },
  ], []);

  const exportConfig = useMemo(() => ({
    entityName: "purchases",
    columnMapping: {
      number: "Purchase",
      supplierName: "Supplier",
      reference: "Reference",
      purchaseDate: "Purchase Date",
      status: "Status",
      total: "Total",
      currency: "Currency",
      receivedAt: "Received",
    },
    columnWidths: [
      { wch: 16 },
      { wch: 24 },
      { wch: 18 },
      { wch: 14 },
      { wch: 12 },
      { wch: 14 },
      { wch: 10 },
      { wch: 20 },
    ],
    headers: ["number", "supplierName", "reference", "purchaseDate", "status", "total", "currency", "receivedAt"],
    transformFunction: (row: PurchaseHeader) => ({
      number: row.number,
      supplierName: row.supplierName,
      reference: row.reference ?? "",
      purchaseDate: displayDate(row.purchaseDate),
      status: readable(row.status),
      total: row.total,
      currency: row.currency,
      receivedAt: row.receivedAt ? receiptDate(row.receivedAt) : "",
    }),
    enableCsv: true,
    enableExcel: true,
  }), []);

  return (
    <section className="max-w-7xl space-y-4">
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-3xl font-semibold"><Message text="Purchases" /></h1>
        {can(employee, "purchase.create") && (
          <Button asChild>
            <Link href={inventoryRoutes.newPurchase}><Message text="New purchase" /></Link>
          </Button>
        )}
      </header>
      <InventoryNav employee={employee} current={inventoryRoutes.purchases} />
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm font-medium">
          <Message text="Purchase status" />
          <FieldSelect
            aria-label={t("Purchase status")}
            value={status}
            onValueChange={selectedValue => {
              const next = selectedValue;
              setStatus(next);
              const url = new URL(window.location.href);
              if (next) url.searchParams.set("status", next);
              else url.searchParams.delete("status");
              url.searchParams.set("page", "1");
              window.history.replaceState(window.history.state, "", `${inventoryRoutes.purchases}${url.search}`);
            }}
          >
            <SelectOption value=""><Message text="All statuses" /></SelectOption>
            <SelectOption value="DRAFT"><Message text="Draft" /></SelectOption>
            <SelectOption value="RECEIVED"><Message text="Received" /></SelectOption>
            <SelectOption value="CANCELLED"><Message text="Cancelled" /></SelectOption>
          </FieldSelect>
        </label>
      </div>
      <DataTable<PurchaseHeader, unknown>
        getColumns={getColumns}
        fetchDataFn={fetchDataFn}
        exportConfig={exportConfig}
        idField="id"
        initialData={initialData}
        initialPage={result.page}
        initialPageSize={result.pageSize || 24}
        initialSearch={initialParams.get("search") ?? ""}
        refreshKey={status}
        pageSizeOptions={[10, 24, 50, 100]}
        onRowClick={(row) => router.push(purchasePage(row.id))}
        config={{
          columnResizingTableId: "luypos-purchases",
          enableRowSelection: false,
          enableDateFilter: true,
          enableKeyboardNavigation: true,
          manualSorting: false,
          defaultPageSize: result.pageSize || 24,
          searchPlaceholder: "Search supplier or reference...",
        }}
      />
    </section>
  );
}
