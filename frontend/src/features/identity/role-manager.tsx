"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Message, useMessages } from "@/features/preferences/provider";
import type { ColumnDef } from "@tanstack/react-table";
import axios from "axios";
import { Eye, Pencil, Plus } from "lucide-react";
import { DataTable, type DataFetchParams } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { RowActions } from "@/components/row-actions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useRouter } from "next/navigation";
import { useCallback, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api-error";
import { toDataFetchResult } from "@/lib/data-table-adapter";
import { assignablePermissions, disabledCapabilities, roleTablePage, type CapabilityNode, type Role } from "./role-types";

export function RoleManager({ roles, catalog }: { roles: Role[]; catalog: CapabilityNode[] }) {
  const router = useRouter();
  const t = useMessages();
  const [editor, setEditor] = useState<Role | "new" | null>(null);
  const [message, setMessage] = useState("");
  const [version, setVersion] = useState(0);
  const disabled = disabledCapabilities(catalog);
  const [initialData] = useState(() => toDataFetchResult(roleTablePage(roles, 1, 10)));
  const fetchDataFn = useCallback(async (params: DataFetchParams) => {
    const { data } = await axios.get<Role[]>("/api/restaurant/roles");
    return toDataFetchResult(roleTablePage(data, params.page, params.limit, params.search, params.sort_by, params.sort_order === "desc"));
  }, []);
  const getColumns = useCallback((): ColumnDef<Role, unknown>[] => [
    { accessorKey: "name", header: ({ column }) => <DataTableColumnHeader column={column} title="Role name" />,
      cell: ({ row }) => <span className="font-semibold">{row.original.name}</span>, size: 240 },
    { accessorKey: "code", header: ({ column }) => <DataTableColumnHeader column={column} title="Role code" />, size: 150 },
    { accessorKey: "isBuiltIn", header: ({ column }) => <DataTableColumnHeader column={column} title="Type" />,
      cell: ({ row }) => <Badge variant={row.original.isProtected ? "warning" : "outline"}><Message text={row.original.isProtected ? "Protected" : row.original.isBuiltIn ? "Built-in" : "Custom"} /></Badge>, size: 120 },
    { id: "permissionCount", accessorFn: role => role.permissions.length, header: ({ column }) => <DataTableColumnHeader column={column} title="Permissions" />, size: 130 },
    { id: "actions", header: () => <div className="text-right"><Message text="Actions" /></div>, enableSorting: false, enableHiding: false, size: 90,
      cell: ({ row: { original: role } }) => <div className="flex justify-end"><RowActions name={role.name}>
        <DropdownMenuItem onSelect={() => { setMessage(""); setEditor(role); }}>
          {role.isProtected ? <Eye aria-hidden="true" /> : <Pencil aria-hidden="true" />}
          <Message text={role.isProtected ? "View permissions" : "Edit permissions"} />
        </DropdownMenuItem>
      </RowActions></div> },
  ], []);
  return (
    <section className="max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold"><Message text="Roles and permissions" /></h1>
        <Button onClick={() => { setMessage(""); setEditor("new"); }}><Plus aria-hidden="true" /> <Message text="Add role" /></Button>
      </div>
      {message && <Alert variant="success" role="status">{message}</Alert>}
      {disabled.length > 0 && <EnableCapabilities catalog={disabled} onEnabled={() => {
        setMessage(t("Selected permissions enabled."));
        setVersion(value => value + 1);
        router.refresh();
      }} />}
      <DataTable<Role, unknown> getColumns={getColumns} fetchDataFn={fetchDataFn} idField="code"
        initialData={initialData} refreshKey={version} pageSizeOptions={[10, 25, 50]}
        exportConfig={{ entityName: "roles", columnMapping: {}, columnWidths: [], headers: [], enableCsv: false, enableExcel: false }}
        config={{ columnResizingTableId: "luypos-roles", enableRowSelection: false, enableDateFilter: false, enableExport: false,
          enableUrlState: false, enableColumnFilters: false, defaultPageSize: 10, searchPlaceholder: "Search roles..." }} />
      {editor && (
        <RoleEditor key={editor === "new" ? editor : editor.code} role={editor === "new" ? null : editor}
          catalog={catalog} onClose={() => setEditor(null)} onSaved={() => {
            setEditor(null);
            setMessage(t("Role saved."));
            setVersion(value => value + 1);
            router.refresh();
          }} />
      )}
    </section>
  );
}

function RoleEditor({ role, catalog, onClose, onSaved }: {
  role: Role | null; catalog: CapabilityNode[]; onClose: () => void; onSaved: () => void;
}) {
  const t = useMessages();
  const [name, setName] = useState(role?.name ?? "");
  const [selected, setSelected] = useState(() => new Set(role?.permissions ?? []));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const readOnly = role?.isProtected ?? false;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readOnly) return;
    setBusy(true);
    setError("");
    const data = { name, permissions: [...selected] };
    try {
      if (role) await axios.put(`/api/restaurant/roles/${role.code}`, data);
      else await axios.post("/api/restaurant/roles", data);
      onSaved();
    } catch (failure) {
      setError(getApiErrorMessage(failure, "Unable to save the role."));
    } finally {
      setBusy(false);
    }
  }

  function toggle(codes: string[], checked: boolean) {
    setSelected((prior) => {
      const next = new Set(prior);
      for (const code of codes) {
        if (checked) next.add(code);
        else next.delete(code);
      }
      return next;
    });
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <DialogContent showCloseButton={false} aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
    <form className="min-w-0 space-y-4" onSubmit={submit}>
      <DialogTitle>{role?.name ?? t("New role")}</DialogTitle>
      {!readOnly && (
        <label className="my-4 grid max-w-sm gap-2 text-sm font-medium"><Message text="Role name" />
          <Input value={name} onChange={(event) => setName(event.target.value)}
            minLength={2} maxLength={100} required disabled={busy} />
        </label>
      )}
      <fieldset disabled={busy || readOnly} className="my-4 grid gap-3">
        <legend className="mb-3 font-medium"><Message text="Module and page access" /></legend>
        {catalog.map((node) => (
          <details key={node.label} className="rounded-lg border bg-background px-4 py-3">
            <summary className="cursor-pointer font-semibold"><Message text={node.label} /></summary>
            {!readOnly && <GroupToggle node={node} selected={selected} toggle={toggle} />}
            <ul className="mt-3 grid gap-2">
              {node.children.map((child) => <Capability key={child.label} node={child} selected={selected} toggle={toggle} />)}
            </ul>
          </details>
        ))}
      </fieldset>
      {error && <Alert className="mb-3" variant="destructive" role="alert">{error}</Alert>}
      <div className="sticky bottom-0 flex justify-end gap-2 border-t bg-card py-3">
        {!readOnly && <Button type="submit" disabled={busy}><Message text={busy ? "Saving…" : "Save role"} /></Button>}
        <Button type="button" onClick={onClose} variant="outline" disabled={busy}><Message text={readOnly ? "Close" : "Cancel"} /></Button>
      </div>
    </form>
    </DialogContent>
    </Dialog>
  );
}

function Capability({ node, selected, toggle }: {
  node: CapabilityNode;
  selected: Set<string>;
  toggle: (permissions: string[], checked: boolean) => void;
}) {
  const code = node.permission;
  return (
    <li className="pl-2 text-sm">
      {code ? (
        <label className="flex min-h-8 items-center gap-2">
          <Checkbox checked={selected.has(code)} disabled={!node.canAssign}
            onCheckedChange={checkedValue => toggle([code], (checkedValue === true))} />
          <span className={node.kind === "PAGE" ? "font-medium" : "capitalize"}>
            <Message text={node.label} />{node.kind === "PAGE" && <> · <Message text="View" /></>}
          </span>
          {!node.canAssign && <span className="text-xs text-muted-foreground"><Message text={node.isEnabled === false ? "Disabled" : "Owner only"} /></span>}
        </label>
      ) : <GroupToggle node={node} selected={selected} toggle={toggle} />}
      {node.children.length > 0 && (
        <ul className="my-1 border-l border-border pl-3">
          {node.children.map((child) => <Capability key={child.label} node={child} selected={selected} toggle={toggle} />)}
        </ul>
      )}
    </li>
  );
}

function EnableCapabilities({ catalog, onEnabled }: { catalog: CapabilityNode[]; onEnabled: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return <form className="mt-4 space-y-2 rounded-lg border bg-card p-4" onSubmit={async event => {
    event.preventDefault();
    const permissions = new FormData(event.currentTarget).getAll("enable");
    if (!permissions.length) return;
    setBusy(true);
    setError("");
    try {
      await axios.post("/api/restaurant/roles/catalog/enable", { permissions });
      onEnabled();
    } catch (failure) { setError(getApiErrorMessage(failure, "The selected permissions could not be enabled.")); }
    finally { setBusy(false); }
  }}>
    <h2 className="font-semibold"><Message text="Enable permissions" /></h2>
    {error && <Alert variant="destructive" role="alert">{error}</Alert>}
    <fieldset className="grid gap-1 sm:grid-cols-2" disabled={busy}>
      {catalog.map(node => <label className="flex items-center gap-2 text-sm" key={node.permission}>
        <Checkbox name="enable" value={node.permission ?? ""} />{node.permission}
      </label>)}
    </fieldset>
    <Button type="submit" disabled={busy}><Message text="Enable selected" /></Button>
  </form>;
}

function GroupToggle({ node, selected, toggle }: {
  node: CapabilityNode; selected: Set<string>; toggle: (permissions: string[], checked: boolean) => void;
}) {
  const t = useMessages();
  const permissions = assignablePermissions(node);
  const checked = permissions.length > 0 && permissions.every((code) => selected.has(code));
  const partial = !checked && permissions.some((code) => selected.has(code));
  return (
    <label className="flex min-h-8 items-center gap-2 text-sm font-medium">
      {permissions.length > 0 && (
        <Checkbox checked={partial ? "indeterminate" : checked}
          onCheckedChange={checkedValue => toggle(permissions, (checkedValue === true))} />
      )}
      {node.kind === "MODULE" ? t("Select all {name} permissions", { name: t(node.label) }) : t(node.label)}
    </label>
  );
}
