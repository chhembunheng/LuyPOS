"use client";

import { PageHeader } from "@/components/page-header";
import { Message } from "@/features/preferences/provider";
import type { ColumnDef } from "@tanstack/react-table";
import axios from "axios";
import { Printer } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo } from "react";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { DataTable, type DataFetchParams, type DataFetchResult } from "@/components/data-table/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { canOpenWorkspace, cashierWorkspace, type EmployeeSession } from "@/features/identity/access";
import { toDataFetchResult } from "@/lib/data-table-adapter";
import { money, readable, receiptDate } from "./display";
import { billingApi, invoicePage, receiptPage, posRoute, restaurantApi } from "./routes";
import type { InvoicePage, InvoiceRow } from "./types";

const INVOICE_PAGE_SIZE = 25;

export function InvoicesScreen({
  employee,
  result,
}: {
  employee: EmployeeSession;
  result: InvoicePage;
}) {
  const router = useRouter();

  const initialData = useMemo(
    () => toDataFetchResult({ ...result, pageSize: INVOICE_PAGE_SIZE }, INVOICE_PAGE_SIZE),
    [result],
  );

  const fetchDataFn = useCallback(async (params: DataFetchParams): Promise<DataFetchResult<InvoiceRow>> => {
    const response = await axios.get<InvoicePage>(`${restaurantApi(billingApi.invoices)}?page=${params.page}`);
    let items = response.data.items;
    let total = response.data.total;

    if (params.search) {
      const needle = params.search.toLowerCase();
      items = items.filter(
        (item) =>
          item.number.toLowerCase().includes(needle) ||
          item.tableNumber.toLowerCase().includes(needle) ||
          item.state.toLowerCase().includes(needle),
      );
      total = items.length;
    }

    if (params.from_date || params.to_date) {
      const fromTime = params.from_date ? new Date(`${params.from_date}T00:00:00`).getTime() : null;
      const toTime = params.to_date ? new Date(`${params.to_date}T23:59:59.999`).getTime() : null;
      items = items.filter((item) => {
        const ms = new Date(item.createdAt).getTime();
        if (Number.isNaN(ms)) return false;
        if (fromTime !== null && ms < fromTime) return false;
        if (toTime !== null && ms > toTime) return false;
        return true;
      });
      total = items.length;
    }

    return toDataFetchResult(
      {
        items,
        page: response.data.page,
        pageSize: INVOICE_PAGE_SIZE,
        total,
      },
      INVOICE_PAGE_SIZE,
    );
  }, []);

  const getColumns = useCallback((): ColumnDef<InvoiceRow, unknown>[] => [
    {
      accessorKey: "number",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Invoice" />,
      cell: ({ row }) => (
        <Link className="font-medium underline underline-offset-2" href={invoicePage(row.original.id)}>
          {row.original.number}
        </Link>
      ),
      size: 160,
    },
    {
      accessorKey: "tableNumber",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Table" />,
      size: 110,
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Issued" />,
      cell: ({ row }) => receiptDate(row.original.createdAt),
      size: 180,
    },
    {
      accessorKey: "total",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Total" />,
      cell: ({ row }) => money(row.original.total, row.original.currency),
      size: 130,
    },
    {
      accessorKey: "balance",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Balance" />,
      cell: ({ row }) => money(row.original.balance, row.original.currency),
      size: 130,
    },
    {
      accessorKey: "state",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
      cell: ({ row }) => {
        const s = row.original.state;
        const variant = s === "PAID" || s === "CLOSED" ? "success" : s === "VOID" || s === "REFUNDED" ? "destructive" : "warning";
        return <Badge variant={variant}>{readable(s)}</Badge>;
      },
      size: 140,
    },
    {
      id: "receipt",
      header: () => <Message text="Action" />,
      cell: ({ row }) => <Button asChild variant="outline" size="sm">
        <Link href={receiptPage(row.original.id)} target="_blank" rel="noopener" onClick={event => event.stopPropagation()}>
          <Printer className="size-4" /><Message text="Reprint receipt" />
        </Link>
      </Button>,
    },
  ], []);

  const exportConfig = useMemo(() => ({
    entityName: "invoices",
    columnMapping: {
      number: "Invoice",
      tableNumber: "Table",
      createdAt: "Issued",
      total: "Total",
      balance: "Balance",
      currency: "Currency",
      state: "Status",
    },
    columnWidths: [
      { wch: 18 },
      { wch: 10 },
      { wch: 20 },
      { wch: 14 },
      { wch: 14 },
      { wch: 10 },
      { wch: 16 },
    ],
    headers: ["number", "tableNumber", "createdAt", "total", "balance", "currency", "state"],
    transformFunction: (row: InvoiceRow) => ({
      number: row.number,
      tableNumber: row.tableNumber,
      createdAt: receiptDate(row.createdAt),
      total: row.total,
      balance: row.balance,
      currency: row.currency,
      state: readable(row.state),
    }),
    enableCsv: true,
    enableExcel: true,
  }), []);

  return (
    <section className="max-w-7xl space-y-4">
      <PageHeader title={<Message text="Invoices" />}>
        {canOpenWorkspace(employee, cashierWorkspace) && (
          <Button asChild variant="outline">
            <Link href={posRoute}><Message text="Cashier POS" /></Link>
          </Button>
        )}
      </PageHeader>
      <DataTable<InvoiceRow, unknown>
        getColumns={getColumns}
        fetchDataFn={fetchDataFn}
        exportConfig={exportConfig}
        idField="id"
        initialData={initialData}
        initialPage={result.page}
        initialPageSize={INVOICE_PAGE_SIZE}
        pageSizeOptions={[25]}
        onRowClick={(row) => router.push(invoicePage(row.id))}
        config={{
          columnResizingTableId: "luypos-invoices",
          enableRowSelection: false,
          enableDateFilter: true,
          enableKeyboardNavigation: true,
          manualSorting: false,
          defaultPageSize: INVOICE_PAGE_SIZE,
          searchPlaceholder: "Filter loaded invoices...",
        }}
      />
    </section>
  );
}
