"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Message } from "@/features/preferences/provider";
import type { ColumnDef } from "@tanstack/react-table";
import axios from "axios";
import { Archive, Pencil, Plus } from "lucide-react";
import { ConfirmActionDialog, type ActionConfirmation } from "@/components/confirm-action-dialog";
import { FieldSelect, SelectOption } from "@/components/field-select";
import { RowActions } from "@/components/row-actions";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, type FormEvent } from "react";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { DataTable, type DataFetchParams } from "@/components/data-table/data-table";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { restaurantApi } from "@/features/billing/routes";
import { can, type EmployeeSession } from "@/features/identity/access";
import { getApiErrorMessage } from "@/lib/api-error";
import { fetchPagedResource, toDataFetchResult } from "@/lib/data-table-adapter";
import { InventoryNav, inputClass } from "./navigation";
import { inventoryRoutes } from "./routes";
import type { Page, Supplier } from "./types";

export function SuppliersScreen({ employee, result, query }: { employee: EmployeeSession; result: Page<Supplier>; query: string }) {
  const router = useRouter();
  const params = useMemo(() => new URLSearchParams(query), [query]);
  const [editor, setEditor] = useState<Supplier | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<ActionConfirmation | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [includeInactive, setIncludeInactive] = useState(params.get("includeInactive") === "true");
  const [mutationVersion, setMutationVersion] = useState(0);
  const selected = editor === "new" ? null : editor;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const payload = { code: values.get("code"), name: values.get("name"), contact: values.get("contact"), email: values.get("email") || null,
      phone: values.get("phone"), address: values.get("address"), isActive: selected?.isActive !== false || values.has("reactivate") };
    setBusy(true);
    setError("");
    try {
      if (selected) await axios.put(restaurantApi(`suppliers/${selected.id}`), payload);
      else await axios.post(restaurantApi("suppliers"), payload);
      setEditor(null);
      setMessage("Supplier saved.");
      setMutationVersion((v) => v + 1);
      router.refresh();
    } catch (failure) {
      setError(getApiErrorMessage(failure, "The supplier could not be saved."));
    } finally { setBusy(false); }
  }

  const archive = useCallback(async (item: Supplier) => {
    setBusy(true);
    setError("");
    try {
      await axios.delete(restaurantApi(`suppliers/${item.id}`));
      setEditor(null);
      setConfirmation(null);
      setMessage("Supplier archived.");
      setMutationVersion((v) => v + 1);
      router.refresh();
    } catch (failure) {
      setError(getApiErrorMessage(failure, "The supplier could not be archived."));
    } finally { setBusy(false); }
  }, [router]);

  const initialData = useMemo(
    () => toDataFetchResult(result, result.pageSize || 24),
    [result],
  );

  const fetchDataFn = useCallback(
    (fetchParams: DataFetchParams) =>
      fetchPagedResource<Supplier>(restaurantApi("suppliers"), fetchParams, {
        extraParams: { includeInactive: includeInactive ? "true" : undefined },
        fallbackPageSize: result.pageSize || 24,
      }),
    [includeInactive, result.pageSize],
  );

  const canUpdate = can(employee, "supplier.update");
  const canArchive = can(employee, "supplier.archive");

  const getColumns = useCallback((): ColumnDef<Supplier, unknown>[] => [
    {
      accessorKey: "name",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Supplier" />,
      cell: ({ row }) => (
        <div>
          <span className="font-medium">{row.original.name}</span>
          <small className="block font-mono text-xs text-muted-foreground">{row.original.code}</small>
        </div>
      ),
      size: 220,
    },
    {
      id: "contactInfo",
      accessorFn: (row) => [row.contact, row.phone, row.email].filter(Boolean).join(" · ") || "—",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Contact" />,
      cell: ({ row }) => [row.original.contact, row.original.phone, row.original.email].filter(Boolean).join(" · ") || "—",
      size: 260,
    },
    {
      accessorKey: "address",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Address" />,
      cell: ({ row }) => row.original.address ?? "—",
      size: 220,
    },
    {
      accessorKey: "isActive",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
      cell: ({ row }) => (
        <Badge variant={row.original.isActive ? "success" : "secondary"}>
          <Message text={row.original.isActive ? "Active" : "Archived"} />
        </Badge>
      ),
      size: 120,
    },
    {
      id: "actions",
      header: () => <div className="text-right"><Message text="Actions" /></div>,
      cell: ({ row }) => {
        const item = row.original;
        return <div className="flex justify-end">
          <RowActions name={item.name} disabled={busy}>
            {canUpdate && <DropdownMenuItem onSelect={() => { setError(""); setEditor(item); }}>
              <Pencil aria-hidden="true" /> <Message text="Edit" />
            </DropdownMenuItem>}
            {item.isActive && canArchive && (canUpdate ? <DropdownMenuSeparator /> : null)}
            {item.isActive && canArchive && <DropdownMenuItem variant="destructive" onSelect={() => {
              setError("");
              setMessage("");
              setConfirmation({
                title: `Archive ${item.name}?`,
                description: "Archived suppliers are hidden from new purchases. Existing purchases keep their supplier.",
                label: "Archive supplier",
                confirm: () => void archive(item),
              });
            }}><Archive aria-hidden="true" /> <Message text="Archive" /></DropdownMenuItem>}
          </RowActions>
        </div>;
      },
      enableSorting: false,
      enableHiding: false,
      size: 84,
    },
  ], [archive, busy, canArchive, canUpdate]);

  const exportConfig = useMemo(() => ({
    entityName: "suppliers",
    columnMapping: {
      code: "Code",
      name: "Supplier",
      contact: "Contact",
      phone: "Phone",
      email: "Email",
      address: "Address",
      isActive: "Status",
    },
    columnWidths: [{ wch: 16 }, { wch: 24 }, { wch: 20 }, { wch: 16 }, { wch: 24 }, { wch: 28 }, { wch: 12 }],
    headers: ["code", "name", "contact", "phone", "email", "address", "isActive"],
    transformFunction: (row: Supplier) => ({
      code: row.code,
      name: row.name,
      contact: row.contact ?? "",
      phone: row.phone ?? "",
      email: row.email ?? "",
      address: row.address ?? "",
      isActive: row.isActive ? "Active" : "Archived",
    }),
    enableCsv: true,
    enableExcel: true,
  }), []);

  return <section className="max-w-7xl space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-semibold"><Message text="Suppliers" /></h1>
      {can(employee, "supplier.create") && <Button type="button" onClick={() => { setError(""); setEditor("new"); }}><Plus aria-hidden="true" /> <Message text="Add supplier" /></Button>}
    </header>
    <InventoryNav employee={employee} current={inventoryRoutes.suppliers} />
    <ConfirmActionDialog confirmation={confirmation} busy={busy} error={error} onClose={() => setConfirmation(null)} />
    {error && !confirmation && <Alert variant="destructive" role="alert">{error}</Alert>}
    {message && <Alert variant="success" role="status">{message}</Alert>}
    {editor && <form className="space-y-4 rounded-lg border bg-card p-4" onSubmit={save} key={selected?.id ?? "new"}>
      <h2 className="font-semibold">{selected ? "Edit supplier" : "New supplier"}</h2>
      <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm"><Message text="Supplier code" /><input className={inputClass} name="code" required pattern="[A-Za-z0-9][A-Za-z0-9_\-]{0,31}" maxLength={32} defaultValue={selected?.code ?? ""} /></label>
        <label className="grid gap-1 text-sm"><Message text="Supplier name" /><input className={inputClass} name="name" required maxLength={140} defaultValue={selected?.name ?? ""} /></label>
        <label className="grid gap-1 text-sm"><Message text="Contact person" /><input className={inputClass} name="contact" maxLength={120} defaultValue={selected?.contact ?? ""} /></label>
        <label className="grid gap-1 text-sm"><Message text="Email" /><input type="email" className={inputClass} name="email" maxLength={254} defaultValue={selected?.email ?? ""} /></label>
        <label className="grid gap-1 text-sm"><Message text="Phone" /><input type="tel" className={inputClass} name="phone" maxLength={40} defaultValue={selected?.phone ?? ""} /></label>
        <label className="grid gap-1 text-sm"><Message text="Address" /><input className={inputClass} name="address" maxLength={300} defaultValue={selected?.address ?? ""} /></label>
        {selected?.isActive === false && <label className="flex items-center gap-2 text-sm"><Checkbox name="reactivate" /> <Message text="Reactivate supplier" /></label>}
      </fieldset>
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}><Message text="Save supplier" /></Button>
        <Button type="button" disabled={busy} variant="outline" onClick={() => setEditor(null)}><Message text="Cancel" /></Button>
      </div>
    </form>}
    <label className="grid w-fit min-w-44 gap-1 text-sm font-medium"><Message text="Suppliers" />
      <FieldSelect value={includeInactive ? "all" : "active"} onValueChange={value => {
        const next = value === "all";
        setIncludeInactive(next);
        const url = new URL(window.location.href);
        if (next) url.searchParams.set("includeInactive", "true");
        else url.searchParams.delete("includeInactive");
        url.searchParams.set("page", "1");
        window.history.replaceState(window.history.state, "", `${inventoryRoutes.suppliers}${url.search}`);
      }}>
        <SelectOption value="active"><Message text="Active only" /></SelectOption>
        <SelectOption value="all"><Message text="Include archived" /></SelectOption>
      </FieldSelect>
    </label>
    <DataTable<Supplier, unknown>
      getColumns={getColumns}
      fetchDataFn={fetchDataFn}
      exportConfig={exportConfig}
      idField="id"
      initialData={initialData}
      initialPage={result.page}
      initialPageSize={result.pageSize || 24}
      initialSearch={params.get("search") ?? ""}
      refreshKey={`${mutationVersion}:${includeInactive}`}
      pageSizeOptions={[10, 24, 50, 100]}
      config={{
        columnResizingTableId: "luypos-suppliers",
        enableRowSelection: false,
        enableDateFilter: false,
        enableKeyboardNavigation: true,
        manualSorting: false,
        defaultPageSize: result.pageSize || 24,
        searchPlaceholder: "Search supplier or code...",
      }}
    />
  </section>;
}

