"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { useMemo } from "react";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { CatalogManager, type CatalogScreenData } from "@/features/catalog/catalog-manager";
import { localFields, NameCell, Names, StatusFields } from "@/features/catalog/catalog-fields";
import { diningRoutes } from "@/features/identity/access";
import type { Area } from "./types";

export function AreasScreen(props: CatalogScreenData<Area>) {
  const route = diningRoutes.areas;
  const columns = useMemo<ColumnDef<Area, unknown>[]>(() => [
    {
      accessorKey: "name",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Area" />,
      cell: ({ row }) => <NameCell {...row.original} />,
      size: 240,
    },
    {
      accessorKey: "displayOrder",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Display order" />,
      size: 140,
    },
  ], []);

  const exportConfig = useMemo(() => ({
    entityName: "dining-areas",
    columnMapping: { name: "Area", nameKh: "Khmer Name", displayOrder: "Display Order", isActive: "Availability" },
    columnWidths: [{ wch: 24 }, { wch: 24 }, { wch: 14 }, { wch: 14 }],
    headers: ["name", "nameKh", "displayOrder", "isActive"],
    transformFunction: (row: Area) => ({
      name: row.name,
      nameKh: row.nameKh ?? "",
      displayOrder: row.displayOrder,
      isActive: row.isActive ? "Available" : "Unavailable",
    }),
  }), []);

  return <CatalogManager {...props} title={route.label} itemLabel="dining area" path={route.page} resource={route.resource}
    permission={route.permission} columns={columns} exportConfig={exportConfig} headers={["Area", "Display order"]}
    cells={(item) => [<NameCell key="name" {...item} />, item.displayOrder]}
    renderFields={(item) => <><Names item={item} /><StatusFields item={item} /></>}
    toPayload={localFields} />;
}
