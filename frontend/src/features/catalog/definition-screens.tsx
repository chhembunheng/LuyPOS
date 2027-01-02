"use client";

import { toast } from "sonner";

import { Checkbox } from "@/components/ui/checkbox";
import { Message, useMessages } from "@/features/preferences/provider";
import { ChevronLeft, Users } from "lucide-react";
import Link from "next/link";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { FieldSelect, SelectOption } from "@/components/field-select";
import type { ColumnDef } from "@tanstack/react-table";
import axios from "axios";
import { useMemo, useRef, useState, type FormEvent } from "react";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { can, catalogRoutes } from "@/features/identity/access";
import { getApiErrorMessage } from "@/lib/api-error";
import { Field, localFields, money, NameCell, Names, optionalField, StatusFields, TextField } from "./catalog-fields";
import { CatalogManager, type CatalogScreenData } from "./catalog-manager";
import type { Category, Modifier, ModifierGroup, Station, StationAssignments, Variant } from "./types";

export function CategoriesScreen(props: CatalogScreenData<Category>) {
  const route = catalogRoutes.categories;
  const columns = useMemo<ColumnDef<Category, unknown>[]>(() => [
    {
      accessorKey: "name",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Category" />,
      cell: ({ row }) => <NameCell {...row.original} />,
      size: 260,
    },
    {
      accessorKey: "displayOrder",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Display order" />,
      size: 140,
    },
  ], []);

  const exportConfig = useMemo(() => ({
    entityName: "categories",
    columnMapping: { name: "Category", nameKh: "Khmer Name", displayOrder: "Display Order", isActive: "Availability" },
    columnWidths: [{ wch: 24 }, { wch: 24 }, { wch: 14 }, { wch: 14 }],
    headers: ["name", "nameKh", "displayOrder", "isActive"],
    transformFunction: (row: Category) => ({
      name: row.name,
      nameKh: row.nameKh ?? "",
      displayOrder: row.displayOrder,
      isActive: row.isActive ? "Available" : "Unavailable",
    }),
  }), []);

  return <CatalogManager {...props} title="Categories" itemLabel="category" path={route.page} resource={route.resource}
    permission={route.permission} columns={columns} exportConfig={exportConfig} headers={["Category", "Display order"]} cells={(item) =>
      [<NameCell key="name" {...item} />, item.displayOrder]}
    renderFields={(item) => <>
      <Names item={item} />
      <TextField label="Description" name="description" maxLength={500} defaultValue={item?.description ?? ""} />
      <StatusFields item={item} />
    </>}
    toPayload={(data) => ({ ...localFields(data), description: optionalField(data, "description") })} />;
}

const kinds = ["KITCHEN", "BAR", "DESSERT", "CUSTOM"];

export function StationsScreen(props: CatalogScreenData<Station>) {
  const t = useMessages();
  const [assignment, setAssignment] = useState<{ station: Station; value: StationAssignments } | null>(null);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [loading, setLoading] = useState(false);
  const route = catalogRoutes.stations;

  const columns = useMemo<ColumnDef<Station, unknown>[]>(() => [
    {
      accessorKey: "name",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Station" />,
      cell: ({ row }) => <NameCell {...row.original} />,
      size: 240,
    },
    {
      accessorKey: "code",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Code" />,
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.code}</span>,
      size: 140,
    },
    {
      accessorKey: "kind",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Type" />,
      size: 120,
    },
    {
      accessorKey: "displayOrder",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Display order" />,
      size: 140,
    },
  ], []);

  const exportConfig = useMemo(() => ({
    entityName: "stations",
    columnMapping: { name: "Station", nameKh: "Khmer Name", code: "Code", kind: "Type", displayOrder: "Display Order", isActive: "Availability" },
    columnWidths: [{ wch: 24 }, { wch: 24 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 14 }],
    headers: ["name", "nameKh", "code", "kind", "displayOrder", "isActive"],
    transformFunction: (row: Station) => ({
      name: row.name,
      nameKh: row.nameKh ?? "",
      code: row.code,
      kind: row.kind,
      displayOrder: row.displayOrder,
      isActive: row.isActive ? "Available" : "Unavailable",
    }),
  }), []);

  async function open(station: Station) {
    setLoading(true);
    setNotice(null);
    try {
      const response = await axios.get<StationAssignments>(`/api/restaurant/stations/${station.id}/employees`);
      setAssignment({ station, value: response.data });
    } catch (error) {
      setNotice({ text: getApiErrorMessage(error, "Unable to load station assignments."), error: true });
    } finally {
      setLoading(false);
    }
  }

  return <>
    <CatalogManager {...props} title="Preparation stations" itemLabel="station" path={route.page} resource={route.resource}
      permission={route.permission} columns={columns} exportConfig={exportConfig} headers={["Station", "Code", "Type", "Display order"]}
      cells={(item) => [<NameCell key="name" {...item} />, item.code, item.kind, item.displayOrder]}
      extraActions={can(props.session, "station.assign") ? (item) =>
        <DropdownMenuItem disabled={loading} onSelect={() => void open(item)}><Users aria-hidden="true" /> <Message text="Assign employees" /></DropdownMenuItem> : undefined}
      renderFields={(item) => <>
        <Names item={item} />
        <TextField label="Code" name="code" required maxLength={32} pattern="[A-Za-z0-9][A-Za-z0-9_\x2D]{0,31}" defaultValue={item?.code} />
        <Field label="Station type"><FieldSelect name="kind" defaultValue={item?.kind ?? "CUSTOM"}>
          {kinds.map((kind) => <SelectOption key={kind}>{kind}</SelectOption>)}
        </FieldSelect></Field>
        <StatusFields item={item} />
      </>}
      toPayload={(data) => ({ ...localFields(data), code: data.get("code"), kind: data.get("kind") })} />
    {notice && <Alert className="mt-4" variant="destructive" role="alert">{notice.text}</Alert>}
    {assignment && <AssignmentForm key={assignment.station.id} {...assignment}
      close={() => setAssignment(null)}
      saved={() => { setAssignment(null); toast.success(t("Station assignments saved.")); }} />}
  </>;
}

function AssignmentForm({ station, value, close, saved }: { station: Station; value: StationAssignments; close: () => void; saved: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const employeeIds = new FormData(event.currentTarget).getAll("employeeId").map(Number);
    setError("");
    setBusy(true);
    try {
      await axios.put(`/api/restaurant/stations/${station.id}/employees`, { employeeIds });
      saved();
    } catch (failure) {
      setError(getApiErrorMessage(failure, "Unable to save station assignments."));
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={submit} className="mt-5 max-w-xl rounded-lg border border-border bg-card p-5">
    <h2 className="text-lg font-semibold"><Message text="Employees assigned to" /> {station.name}</h2>
    <fieldset className="my-4 grid max-h-64 gap-2 overflow-auto" disabled={busy}>
      {value.employees.map((employee) => <label key={employee.id} className="flex items-center gap-2 text-sm">
        <Checkbox name="employeeId" value={String(employee.id)} defaultChecked={value.employeeIds.includes(employee.id)} />
        <span className="min-w-0"><span className="block">{employee.displayName || employee.displayNameEn || employee.username}{!employee.enabled && " (unavailable)"}</span>{(employee.displayName || employee.displayNameEn) && <span className="block text-xs text-muted-foreground">{employee.displayNameEn ? employee.displayNameEn + " · " : ""}@{employee.username}</span>}</span>
      </label>)}
      {value.employees.length === 0 && <p className="text-sm"><Message text="There are no eligible employees." /></p>}
    </fieldset>
    {error && <Alert className="mb-3" variant="destructive" role="alert">{error}</Alert>}
    <div className="flex gap-2">
      <Button type="submit" disabled={busy}><Message text={busy ? "Saving…" : "Save assignments"} /></Button>
      <Button type="button" variant="outline" disabled={busy} onClick={close}><Message text="Cancel" /></Button>
    </div>
  </form>;
}

export function ModifiersScreen(props: CatalogScreenData<ModifierGroup>) {
  const route = catalogRoutes.modifiers;
  const columns = useMemo<ColumnDef<ModifierGroup, unknown>[]>(() => [
    {
      accessorKey: "name",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Group" />,
      cell: ({ row }) => <NameCell {...row.original} />,
      size: 240,
    },
    {
      id: "selection",
      accessorFn: (row) => `${row.isRequired ? "Required" : "Optional"} · ${row.minSelections}–${row.maxSelections}`,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Selection" />,
      size: 160,
    },
    {
      id: "optionsCount",
      accessorFn: (row) => row.options.length,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Options" />,
      size: 110,
    },
    {
      accessorKey: "displayOrder",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Display order" />,
      size: 140,
    },
  ], []);

  const exportConfig = useMemo(() => ({
    entityName: "modifier-groups",
    columnMapping: { name: "Group", nameKh: "Khmer Name", selection: "Selection", optionsCount: "Options", displayOrder: "Display Order", isActive: "Availability" },
    columnWidths: [{ wch: 24 }, { wch: 24 }, { wch: 20 }, { wch: 10 }, { wch: 14 }, { wch: 14 }],
    headers: ["name", "nameKh", "selection", "optionsCount", "displayOrder", "isActive"],
    transformFunction: (row: ModifierGroup) => ({
      name: row.name,
      nameKh: row.nameKh ?? "",
      selection: `${row.isRequired ? "Required" : "Optional"} (${row.minSelections}-${row.maxSelections})`,
      optionsCount: row.options.length,
      displayOrder: row.displayOrder,
      isActive: row.isActive ? "Available" : "Unavailable",
    }),
  }), []);

  return <CatalogManager {...props} title={route.label} itemLabel="add-on group" path={route.page} resource={route.resource}
    permission={route.permission} columns={columns} exportConfig={exportConfig} headers={["Group", "Selection", "Options", "Display order"]}
    cells={(item) => [<NameCell key="name" {...item} />, `${item.isRequired ? "Required" : "Optional"} · ${item.minSelections}–${item.maxSelections}`,
      item.options.length, item.displayOrder]}
    renderFields={(item) => <ModifierFields item={item} />}
    toPayload={(data) => ({
      ...localFields(data),
      minSelections: Number(data.get("minSelections")),
      maxSelections: Number(data.get("maxSelections")),
      options: data.getAll("optionKey").map((key) => {
        const prefix = `option-${key}-`;
        return {
          id: Number(data.get(prefix + "id")) || null,
          name: data.get(prefix + "name"),
          nameKh: optionalField(data, prefix + "nameKh"),
          additionalPrice: Number(data.get(prefix + "price")),
          displayOrder: Number(data.get(prefix + "order")),
          isActive: data.has(prefix + "active"),
        };
      }),
    })} />;
}

function ModifierFields({ item }: { item?: ModifierGroup }) {
  const [options, setOptions] = useState<{ key: string; value?: Modifier }[]>(
    () => item ? item.options.map((value) => ({ key: `existing-${value.id}`, value })) : [{ key: "new-0" }]);
  const next = useRef(1);
  return <>
    <Names item={item} />
    <TextField label="Minimum selections" name="minSelections" type="number" required min={0} max={50} defaultValue={item?.minSelections ?? 0} />
    <TextField label="Maximum selections" name="maxSelections" type="number" required min={1} max={50} defaultValue={item?.maxSelections ?? 1} />
    <StatusFields item={item} />
    <div className="grid gap-3 sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold"><Message text="Options" /></h3>
        <Button type="button" variant="outline" size="sm" disabled={options.length >= 50} onClick={() => {
          const key = `new-${next.current++}`;
          setOptions((rows) => [...rows, { key }]);
        }}><Message text="Add option" /></Button>
      </div>
      {options.map(({ key, value }, index) => {
        const prefix = `option-${key}-`;
        return <fieldset key={key} className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-2">
          <legend className="px-1 text-sm font-medium"><Message text="Option" /> {index + 1}</legend>
          <input type="hidden" name="optionKey" value={key} />
          <input type="hidden" name={prefix + "id"} value={value?.id ?? ""} />
          <TextField label="Name (English)" name={prefix + "name"} required maxLength={160} defaultValue={value?.name} />
          <TextField label="Name (Khmer)" name={prefix + "nameKh"} lang="km" maxLength={160} defaultValue={value?.nameKh ?? ""} />
          <TextField label="Additional price" name={prefix + "price"} type="number" min={0} step={0.01} required defaultValue={value?.additionalPrice ?? 0} />
          <TextField label="Display order" name={prefix + "order"} type="number" min={0} max={1000000} required defaultValue={value?.displayOrder ?? index} />
          <label className="flex items-center gap-2 text-sm"><Checkbox name={prefix + "active"}
            defaultChecked={value?.isActive ?? true} /> <Message text="Available" /></label>
          <div className="justify-self-end">
            <Button type="button" size="sm" variant="ghost" onClick={() => setOptions((rows) => rows.filter((row) => row.key !== key))}><Message text="Remove option" /></Button>
          </div>
        </fieldset>;
      })}
    </div>
  </>;
}

export function VariantsScreen({ productId, productName, ...props }: CatalogScreenData<Variant> & {
  productId: number; productName: string;
}) {
  const route = catalogRoutes.variants;
  const columns = useMemo<ColumnDef<Variant, unknown>[]>(() => [
    {
      accessorKey: "name",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Option" />,
      cell: ({ row }) => <NameCell {...row.original} />,
      size: 220,
    },
    {
      accessorKey: "sku",
      header: ({ column }) => <DataTableColumnHeader column={column} title="SKU" />,
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.sku}</span>,
      size: 130,
    },
    {
      accessorKey: "unitPrice",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Selling price" />,
      cell: ({ row }) => money(row.original.unitPrice),
      size: 130,
    },
    {
      accessorKey: "displayOrder",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Display order" />,
      size: 140,
    },
  ], []);

  const exportConfig = useMemo(() => ({
    entityName: "variants",
    columnMapping: { name: "Variant", nameKh: "Khmer Name", sku: "SKU", unitPrice: "Selling Price", displayOrder: "Display Order", isActive: "Availability" },
    columnWidths: [{ wch: 24 }, { wch: 24 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 14 }],
    headers: ["name", "nameKh", "sku", "unitPrice", "displayOrder", "isActive"],
    transformFunction: (row: Variant) => ({
      name: row.name,
      nameKh: row.nameKh ?? "",
      sku: row.sku,
      unitPrice: row.unitPrice,
      displayOrder: row.displayOrder,
      isActive: row.isActive ? "Available" : "Unavailable",
    }),
  }), []);

  return <CatalogManager {...props} title={route.label} itemLabel="option" path={route.page}
    headerDescription={<><Message text="Product" />: {productName}</>}
    headerActions={<Button asChild variant="outline"><Link href={route.page}><ChevronLeft aria-hidden="true" /><Message text="Choose a different product" /></Link></Button>}
    resource={`${route.resource}/${productId}`} permission={route.permission} scope={{ key: "productId", value: productId }}
    columns={columns} exportConfig={exportConfig} headers={["Option", "SKU", "Selling price", "Display order"]}
    cells={(item) => [<NameCell key="name" {...item} />, item.sku, money(item.unitPrice), item.displayOrder]}
    renderFields={(item) => <>
      <Names item={item} />
      <TextField label="SKU" name="sku" required maxLength={64} pattern="[A-Za-z0-9][A-Za-z0-9_.\x2D]{0,63}" defaultValue={item?.sku} />
      <TextField label="Selling price" name="unitPrice" type="number" min={0} step={0.01} required defaultValue={item?.unitPrice ?? 0} />
      <StatusFields item={item} />
    </>}
    toPayload={(data) => ({ ...localFields(data), sku: data.get("sku"), unitPrice: Number(data.get("unitPrice")) })} />;
}
