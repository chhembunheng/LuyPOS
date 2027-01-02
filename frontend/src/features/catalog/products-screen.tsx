"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Message } from "@/features/preferences/provider";
import { Layers } from "lucide-react";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { FieldSelect, SelectOption } from "@/components/field-select";
import type { ColumnDef } from "@tanstack/react-table";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { Button } from "@/components/ui/button";
import { can, catalogRoutes } from "@/features/identity/access";
import { inventoryRoutes } from "@/features/inventory/routes";
import { CatalogManager, type CatalogScreenData } from "./catalog-manager";
import { Field, localFields, money, NameCell, Names, optionalField, StatusFields, TextField } from "./catalog-fields";
import type { CatalogReference, Product, ProductOptions } from "./types";

const kinds = ["FOOD", "DRINK", "DESSERT", "OTHER"];

function buildProductColumns(costAccess: boolean, categories: CatalogReference[]): ColumnDef<Product, unknown>[] {
  return [
    {
      accessorKey: "name",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Product" />,
      cell: ({ row }) => <div className="flex items-center gap-2.5">
        {row.original.catalog.imageUrl && <Image src={row.original.catalog.imageUrl} alt="" width={36} height={36}
          unoptimized referrerPolicy="no-referrer" className="size-9 shrink-0 rounded-md bg-muted object-cover" />}
        <NameCell name={row.original.name} nameKh={row.original.catalog.nameKh} />
      </div>,
      size: 240,
    },
    {
      accessorKey: "sku",
      header: ({ column }) => <DataTableColumnHeader column={column} title="SKU" />,
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.sku}</span>,
      size: 130,
    },
    {
      id: "category",
      accessorFn: (row) => referenceName(row.catalog.categoryId, categories) ?? "—",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Category" />,
      cell: ({ row }) => referenceName(row.original.catalog.categoryId, categories) ?? "—",
      size: 150,
    },
    {
      accessorKey: "unitPrice",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Selling price" />,
      cell: ({ row }) => money(row.original.unitPrice),
      size: 130,
    },
    ...(costAccess
      ? [{
          accessorKey: "costPrice",
          header: ({ column }) => <DataTableColumnHeader column={column} title="Cost" />,
          cell: ({ row }) => (row.original.costPrice === undefined ? "—" : money(row.original.costPrice)),
          size: 120,
        } satisfies ColumnDef<Product, unknown>]
      : []),
    {
      id: "stockMode",
      accessorFn: (row) => row.catalog.stockTrackingMode,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Stock mode" />,
      cell: ({ row }) => row.original.catalog.stockTrackingMode,
      size: 130,
    },
  ];
}

function buildProductExportConfig(costAccess: boolean, categories: CatalogReference[]) {
  return {
    entityName: "products",
    columnMapping: {
      name: "Product",
      nameKh: "Khmer Name",
      sku: "SKU",
      category: "Category",
      unitPrice: "Selling Price",
      ...(costAccess ? { costPrice: "Cost Price" } : {}),
      stockMode: "Stock Mode",
      isActive: "Availability",
    },
    columnWidths: [
      { wch: 28 },
      { wch: 24 },
      { wch: 16 },
      { wch: 18 },
      { wch: 14 },
      ...(costAccess ? [{ wch: 14 }] : []),
      { wch: 14 },
      { wch: 14 },
    ],
    headers: ["name", "nameKh", "sku", "category", "unitPrice", ...(costAccess ? ["costPrice"] : []), "stockMode", "isActive"],
    transformFunction: (row: Product) => ({
      name: row.name,
      nameKh: row.catalog.nameKh ?? "",
      sku: row.sku,
      category: referenceName(row.catalog.categoryId, categories) ?? "",
      unitPrice: row.unitPrice,
      ...(costAccess ? { costPrice: row.costPrice ?? "" } : {}),
      stockMode: row.catalog.stockTrackingMode,
      isActive: row.isActive ? "Available" : "Unavailable",
    }),
  };
}

export function ProductsScreen({ options, session, result, query }: CatalogScreenData<Product> & { options: ProductOptions }) {
  const costAccess = can(session, "product.cost.view");
  const page = catalogRoutes.products;
  const categories = options.categories;

  const columns = useMemo(
    () => buildProductColumns(costAccess, categories),
    [costAccess, categories],
  );

  const exportConfig = useMemo(
    () => buildProductExportConfig(costAccess, categories),
    [costAccess, categories],
  );

  return <CatalogManager session={session} result={result} query={query} title="Products" itemLabel="product" path={page.page} resource={page.resource} listResource={`${page.resource}/page`} permission={page.permission}
    columns={columns}
    exportConfig={exportConfig}
    headers={["Product", "SKU", "Category", "Selling price", ...(costAccess ? ["Cost"] : []), "Stock mode"]}
    cells={(item) => [
      <NameCell key="name" name={item.name} nameKh={item.catalog.nameKh} />, item.sku,
      referenceName(item.catalog.categoryId, options.categories) ?? "—", money(item.unitPrice),
      ...(costAccess ? [item.costPrice === undefined ? "—" : money(item.costPrice)] : []), item.catalog.stockTrackingMode,
    ]}
    extraActions={can(session, "variant.view") ? (item) =>
      <DropdownMenuItem asChild><Link href={`${catalogRoutes.variants.page}?productId=${item.id}`}><Layers aria-hidden="true" /> <Message text={catalogRoutes.variants.label} /></Link></DropdownMenuItem> : undefined}
    renderFields={(item) => <ProductFields item={item} options={options} costAccess={costAccess} canViewStock={can(session, "inventory.view")} />}
    filters={values => <>
      <ReferenceSelect label="Category" field="categoryId" items={options.categories} value={values.categoryId} empty="All categories" />
      <ReferenceSelect label="Station" field="stationId" items={options.stations} value={values.stationId} empty="All stations" />
    </>}
    toPayload={(data) => {
      const fields = localFields(data);
      return {
        name: fields.name, sku: data.get("sku"), description: optionalField(data, "description"),
        unitPrice: Number(data.get("unitPrice")), ...(costAccess ? { costPrice: Number(data.get("costPrice")) } : {}),
        quantityOnHand: data.has("quantityOnHand") ? Number(data.get("quantityOnHand")) : null,
        reorderLevel: Number(data.get("reorderLevel")), isActive: fields.isActive,
        catalog: {
          categoryId: Number(data.get("categoryId")) || null,
          stationId: Number(data.get("stationId")) || null,
          nameKh: fields.nameKh, descriptionKh: optionalField(data, "descriptionKh"), imageUrl: optionalField(data, "imageUrl"),
          productType: data.get("productType"), stockTrackingMode: data.get("stockTrackingMode"),
          preparationMinutes: data.get("preparationMinutes") === "" ? null : Number(data.get("preparationMinutes")),
          displayOrder: fields.displayOrder, isFeatured: data.has("isFeatured"),
          modifierGroupIds: data.getAll("modifierGroupId").map(Number),
        },
      };
    }} />;
}

function referenceName(id: number | null, options: CatalogReference[]) {
  return id === null ? null : options.find((item) => item.id === id)?.name ?? `Unavailable · #${id}`;
}

function ReferenceSelect({ label, field, items, value, empty }: {
  label: string; field: string; items: CatalogReference[]; value?: number | string | null; empty: string;
}) {
  return <Field label={label}>
    <FieldSelect name={field} defaultValue={value ?? ""}>
      <SelectOption value=""><Message text={empty} /></SelectOption>
      {value && !items.some((item) => item.id === Number(value)) && <SelectOption value={value}><Message text="Unavailable · #" />{value}</SelectOption>}
      {items.map((item) => <SelectOption key={item.id} value={item.id}>{item.name}</SelectOption>)}
    </FieldSelect>
  </Field>;
}

function ProductFields({ item, options, costAccess, canViewStock }: {
  item?: Product; options: ProductOptions; costAccess: boolean; canViewStock: boolean;
}) {
  const config = item?.catalog;
  return <>
    <Names item={item ? { name: item.name, nameKh: item.catalog.nameKh } : undefined} />
    <TextField label="SKU" name="sku" required maxLength={64} defaultValue={item?.sku} />
    <Field label="Product type"><FieldSelect name="productType" defaultValue={config?.productType ?? "OTHER"}>
      {kinds.map((kind) => <SelectOption key={kind}>{kind}</SelectOption>)}
    </FieldSelect></Field>
    <TextField label="Description (English)" name="description" maxLength={500} defaultValue={item?.description ?? ""} />
    <TextField label="Description (Khmer)" name="descriptionKh" lang="km" maxLength={500} defaultValue={config?.descriptionKh ?? ""} />
    <ReferenceSelect label="Category" field="categoryId" items={options.categories} value={config?.categoryId} empty="No category" />
    <ReferenceSelect label="Preparation station" field="stationId" items={options.stations} value={config?.stationId} empty="No station" />
    <TextField label="Image URL or bundled image path" name="imageUrl" inputMode="url" maxLength={1000} defaultValue={config?.imageUrl ?? ""} />
    <TextField label="Preparation time (minutes)" name="preparationMinutes" type="number" min={0} max={1440} defaultValue={config?.preparationMinutes ?? ""} />
    <TextField label="Selling price" name="unitPrice" type="number" min={0} step={0.01} required defaultValue={item?.unitPrice ?? 0} />
    {costAccess && <TextField label="Cost price" name="costPrice" type="number" min={0} step={0.01} required defaultValue={item?.costPrice ?? 0} />}
    <Field label="Stock tracking"><FieldSelect name="stockTrackingMode" defaultValue={config?.stockTrackingMode ?? "NONE"}>
      <SelectOption value="NONE"><Message text="None" /></SelectOption><SelectOption value="DIRECT"><Message text="Direct" /></SelectOption>
    </FieldSelect></Field>
    {config?.stockTrackingMode === "DIRECT" ? <Field label="Quantity on hand">
      <p className="text-sm">{item!.quantityOnHand} · {canViewStock ? <Link className="underline" href={inventoryRoutes.stock}><Message text="Manage in Inventory" /></Link> : "Managed through stock adjustments"}</p>
    </Field> : <TextField label="Quantity on hand" name="quantityOnHand" type="number" min={0} max={2147483647} required defaultValue={item?.quantityOnHand ?? 0} />}
    <TextField label="Reorder level" name="reorderLevel" type="number" min={0} max={2147483647} required defaultValue={item?.reorderLevel ?? 0} />
    <StatusFields item={item ? { isActive: item.isActive, displayOrder: item.catalog.displayOrder } : undefined} />
    <label className="flex items-center gap-2 text-sm"><Checkbox name="isFeatured"  defaultChecked={config?.isFeatured} /> <Message text="Featured" /></label>
    <ProductModifierChoices initial={config?.modifierGroupIds ?? []} options={options.modifierGroups} />
  </>;
}

function ProductModifierChoices({ initial, options }: { initial: number[]; options: CatalogReference[] }) {
  const [selected, setSelected] = useState(initial);
  const [next, setNext] = useState("");
  const available = options.filter((item) => !selected.includes(item.id));

  function move(index: number, offset: number) {
    setSelected((current) => {
      const updated = [...current];
      [updated[index], updated[index + offset]] = [updated[index + offset], updated[index]];
      return updated;
    });
  }

  return <fieldset className="grid gap-2 rounded-md border border-border p-3 sm:col-span-2">
    <legend className="px-1 font-medium"><Message text="Modifier groups" /></legend>
    {selected.map((id, index) => <div key={id} className="flex flex-wrap items-center gap-2 text-sm">
      <input type="hidden" name="modifierGroupId" value={id} />
      <span className="me-auto">{referenceName(id, options)}</span>
      <Button type="button" variant="ghost" size="sm" disabled={index === 0} onClick={() => move(index, -1)}><Message text="Move up" /></Button>
      <Button type="button" variant="ghost" size="sm" disabled={index === selected.length - 1} onClick={() => move(index, 1)}><Message text="Move down" /></Button>
      <Button type="button" variant="outline" size="sm" onClick={() => setSelected((items) => items.filter((item) => item !== id))}><Message text="Remove" /></Button>
    </div>)}
    <div className="flex flex-wrap items-end gap-2">
      <Field label="Group to add"><FieldSelect value={next} onValueChange={selectedValue => setNext(selectedValue)}>
        <SelectOption value=""><Message text="Choose a group" /></SelectOption>{available.map((item) => <SelectOption key={item.id} value={item.id}>{item.name}</SelectOption>)}
      </FieldSelect></Field>
      <Button type="button" size="sm" variant="outline" disabled={!next || selected.length >= 50} onClick={() => {
        setSelected((items) => [...items, Number(next)]);
        setNext("");
      }}><Message text="Add group" /></Button>
    </div>
  </fieldset>;
}
