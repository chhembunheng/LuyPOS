"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { can, catalogRoutes } from "@/features/identity/access";
import { CatalogManager, type CatalogScreenData } from "./catalog-manager";
import { Field, localFields, money, NameCell, Names, optionalField, selectStyle, StatusFields, TextField } from "./catalog-fields";
import type { CatalogReference, Product, ProductOptions } from "./types";

const kinds = ["FOOD", "DRINK", "DESSERT", "OTHER"];

export function ProductsScreen({ options, ...props }: CatalogScreenData<Product> & { options: ProductOptions }) {
  const costAccess = can(props.session, "product.cost.view");
  const page = catalogRoutes.products;
  const params = new URLSearchParams(props.query);
  return <CatalogManager {...props} title="Products" itemLabel="product" path={page.page} resource={page.resource} permission={page.permission}
    headers={["Product", "SKU", "Category", "Selling price", ...(costAccess ? ["Cost"] : []), "Stock mode"]}
    cells={(item) => [
      <NameCell key="name" name={item.name} nameKh={item.catalog.nameKh} />, item.sku,
      referenceName(item.catalog.categoryId, options.categories) ?? "—", money(item.unitPrice),
      ...(costAccess ? [item.costPrice === undefined ? "—" : money(item.costPrice)] : []), item.catalog.stockTrackingMode,
    ]}
    extraActions={can(props.session, "variant.view") ? (item) =>
      <Button variant="ghost" size="sm" asChild><Link href={`${catalogRoutes.variants.page}?productId=${item.id}`}>Variants</Link></Button> : undefined}
    renderFields={(item) => <ProductFields item={item} options={options} costAccess={costAccess} />}
    filters={<>
      <ReferenceSelect label="Category" field="categoryId" items={options.categories} value={params.get("categoryId")} empty="All categories" />
      <ReferenceSelect label="Station" field="stationId" items={options.stations} value={params.get("stationId")} empty="All stations" />
    </>}
    toPayload={(data) => {
      const fields = localFields(data);
      return {
        name: fields.name, sku: data.get("sku"), description: optionalField(data, "description"),
        unitPrice: Number(data.get("unitPrice")), ...(costAccess ? { costPrice: Number(data.get("costPrice")) } : {}),
        quantityOnHand: Number(data.get("quantityOnHand")), reorderLevel: Number(data.get("reorderLevel")), isActive: fields.isActive,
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
    <select name={field} className={selectStyle} defaultValue={value ?? ""}>
      <option value="">{empty}</option>
      {value && !items.some((item) => item.id === Number(value)) && <option value={value}>Unavailable · #{value}</option>}
      {items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
  </Field>;
}

function ProductFields({ item, options, costAccess }: { item?: Product; options: ProductOptions; costAccess: boolean }) {
  const config = item?.catalog;
  return <>
    <Names item={item ? { name: item.name, nameKh: item.catalog.nameKh } : undefined} />
    <TextField label="SKU" name="sku" required maxLength={64} defaultValue={item?.sku} />
    <Field label="Product type"><select name="productType" className={selectStyle} defaultValue={config?.productType ?? "OTHER"}>
      {kinds.map((kind) => <option key={kind}>{kind}</option>)}
    </select></Field>
    <TextField label="Description (English)" name="description" maxLength={500} defaultValue={item?.description ?? ""} />
    <TextField label="Description (Khmer)" name="descriptionKh" lang="km" maxLength={500} defaultValue={config?.descriptionKh ?? ""} />
    <ReferenceSelect label="Category" field="categoryId" items={options.categories} value={config?.categoryId} empty="No category" />
    <ReferenceSelect label="Preparation station" field="stationId" items={options.stations} value={config?.stationId} empty="No station" />
    <TextField label="Image URL (HTTPS)" name="imageUrl" type="url" maxLength={1000} defaultValue={config?.imageUrl ?? ""} />
    <TextField label="Preparation time (minutes)" name="preparationMinutes" type="number" min={0} max={1440} defaultValue={config?.preparationMinutes ?? ""} />
    <TextField label="Selling price" name="unitPrice" type="number" min={0} step={0.01} required defaultValue={item?.unitPrice ?? 0} />
    {costAccess && <TextField label="Cost price" name="costPrice" type="number" min={0} step={0.01} required defaultValue={item?.costPrice ?? 0} />}
    <Field label="Stock tracking"><select name="stockTrackingMode" className={selectStyle} defaultValue={config?.stockTrackingMode ?? "NONE"}>
      <option value="NONE">None</option><option value="DIRECT">Direct</option>
    </select></Field>
    <TextField label="Quantity on hand" name="quantityOnHand" type="number" min={0} max={2147483647} required defaultValue={item?.quantityOnHand ?? 0} />
    <TextField label="Reorder level" name="reorderLevel" type="number" min={0} max={2147483647} required defaultValue={item?.reorderLevel ?? 0} />
    <StatusFields item={item ? { isActive: item.isActive, displayOrder: item.catalog.displayOrder } : undefined} />
    <label className="flex items-center gap-2 text-sm"><input name="isFeatured" type="checkbox" defaultChecked={config?.isFeatured} /> Featured</label>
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

  return <fieldset className="grid gap-2 rounded-md border border-slate-200 p-3 sm:col-span-2">
    <legend className="px-1 font-medium">Modifier groups</legend>
    {selected.map((id, index) => <div key={id} className="flex flex-wrap items-center gap-2 text-sm">
      <input type="hidden" name="modifierGroupId" value={id} />
      <span className="me-auto">{referenceName(id, options)}</span>
      <Button type="button" variant="ghost" size="sm" disabled={index === 0} onClick={() => move(index, -1)}>Move up</Button>
      <Button type="button" variant="ghost" size="sm" disabled={index === selected.length - 1} onClick={() => move(index, 1)}>Move down</Button>
      <Button type="button" variant="outline" size="sm" onClick={() => setSelected((items) => items.filter((item) => item !== id))}>Remove</Button>
    </div>)}
    <div className="flex flex-wrap items-end gap-2">
      <Field label="Group to add"><select className={selectStyle} value={next} onChange={(event) => setNext(event.target.value)}>
        <option value="">Choose a group</option>{available.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></Field>
      <Button type="button" size="sm" variant="outline" disabled={!next || selected.length >= 50} onClick={() => {
        setSelected((items) => [...items, Number(next)]);
        setNext("");
      }}>Add group</Button>
    </div>
  </fieldset>;
}
