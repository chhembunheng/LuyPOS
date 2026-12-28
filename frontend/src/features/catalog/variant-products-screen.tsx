"use client";

import { Layers } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable, type DataFetchParams } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { Button } from "@/components/ui/button";
import { catalogRoutes } from "@/features/identity/access";
import { Message } from "@/features/preferences/provider";
import { fetchPagedResource, toDataFetchResult } from "@/lib/data-table-adapter";
import { NameCell } from "./catalog-fields";
import type { CatalogPage, VariantProduct } from "./types";

const route = catalogRoutes.variants;

function variantPage(productId: number) {
  return `${route.page}?${new URLSearchParams({ productId: String(productId) })}`;
}

export function VariantProductsScreen({ result, search }: {
  result: CatalogPage<VariantProduct>; search: string;
}) {
  const router = useRouter();
  const initialData = useMemo(() => toDataFetchResult(result), [result]);
  const fetchDataFn = useCallback((params: DataFetchParams) =>
    fetchPagedResource<VariantProduct>(`/api/restaurant/${route.resource}/products`, params), []);
  const getColumns = useCallback((): ColumnDef<VariantProduct, unknown>[] => [
    { accessorKey: "name", header: ({ column }) => <DataTableColumnHeader column={column} title="Product" />,
      cell: ({ row }) => <Link href={variantPage(row.original.id)} className="underline-offset-4 hover:underline"><NameCell {...row.original} /></Link>, size: 310 },
    { accessorKey: "sku", header: ({ column }) => <DataTableColumnHeader column={column} title="SKU" />,
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.sku}</span>, size: 150 },
    { id: "actions", header: () => <div className="text-right"><Message text="Actions" /></div>, enableSorting: false, enableHiding: false, size: 170,
      cell: ({ row }) => <div className="flex justify-end"><Button asChild variant="outline" size="sm">
        <Link href={variantPage(row.original.id)}><Layers aria-hidden="true" /><Message text="Manage variants" /></Link>
      </Button></div> },
  ], []);

  return <section className="max-w-7xl space-y-5">
    <header>
      <h1 className="text-3xl font-semibold"><Message text="Variants" /></h1>
      <p className="mt-1 text-sm text-muted-foreground"><Message text="Choose a product to manage its variants." /></p>
    </header>
    <DataTable<VariantProduct, unknown> idField="id" getColumns={getColumns} fetchDataFn={fetchDataFn}
      initialData={initialData} initialPage={result.page} initialPageSize={result.pageSize} initialSearch={search}
      pageSizeOptions={[10, 25, 50, 100]}
      onRowClick={product => router.push(variantPage(product.id))}
      exportConfig={{ entityName: "variant-products", columnMapping: {}, columnWidths: [], headers: [], enableCsv: false, enableExcel: false }}
      config={{ columnResizingTableId: "luypos-variant-products", enableRowSelection: false, enableDateFilter: false,
        enableColumnFilters: false, enableExport: false, enableKeyboardNavigation: true, manualSorting: false,
        defaultPageSize: 25, searchPlaceholder: "Search products..." }} />
  </section>;
}
