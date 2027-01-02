"use client";

import { PageHeader } from "@/components/page-header";
import axios from "axios";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Search, Users } from "lucide-react";
import { useCallback, useState, type FormEvent } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { RowActions } from "@/components/row-actions";
import { DataTable, type DataFetchParams } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { toDataFetchResult } from "@/lib/data-table-adapter";
import { Message, useMessages } from "@/features/preferences/provider";
import { can, type EmployeeSession } from "@/features/identity/access";
import { getApiErrorMessage } from "@/lib/api-error";
import { branchTablePage, updateEmployeeSelection, visibleBranchEmployees, type Branch, type BranchAssignments } from "./branch-options";

export type { Branch } from "./branch-options";
const api = "/api/restaurant/branches";

export function BranchManager({ initial, employee }: { initial: Branch[]; employee: EmployeeSession }) {
  const t = useMessages();
  const router = useRouter();
  const [initialData] = useState(() => toDataFetchResult(branchTablePage(initial, 1, 10)));
  const [editor, setEditor] = useState<Branch | "new" | null>(null);
  const [assignment, setAssignment] = useState<{ branch: Branch; data: BranchAssignments } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const editing = editor && editor !== "new" ? editor : undefined;

  const fetchDataFn = useCallback(async (params: DataFetchParams) => {
    const { data } = await axios.get<Branch[]>(api);
    return toDataFetchResult(branchTablePage(data, params.page, params.limit, params.search, params.sort_by, params.sort_order === "desc"));
  }, []);

  const run = useCallback(async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try { await action(); }
    catch (failure) { setError(getApiErrorMessage(failure, t("Unable to save branch changes."))); }
    finally { setBusy(false); }
  }, [t]);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const input = { code: String(fields.get("code")).trim(), name: String(fields.get("name")).trim(),
      address: String(fields.get("address")).trim() || null, isActive: editing?.id === 1 || fields.get("active") === "on" };
    void run(async () => {
      if (editing) await axios.put<Branch>(`${api}/${editing.id}`, input);
      else await axios.post<Branch>(api, input);
      setEditor(null);
      toast.success(t("Branch saved."));
      setVersion(value => value + 1);
      router.refresh();
    });
  }

  const assign = useCallback((branch: Branch) => {
    setEditor(null);
    void run(async () => {
      const { data } = await axios.get<BranchAssignments>(`${api}/${branch.id}/employees`);
      setAssignment({ branch, data });
    });
  }, [run]);

  function saveAssignments(ids: number[]) {
    if (!assignment) return;
    void run(async () => {
      await axios.put(`${api}/${assignment.branch.id}/employees`, { employeeIds: ids });
      setAssignment(null);
      toast.success(t("Branch assignments saved."));
      setVersion(value => value + 1);
      router.refresh();
    });
  }

  const getColumns = useCallback((): ColumnDef<Branch, unknown>[] => [
    { accessorKey: "code", header: ({ column }) => <DataTableColumnHeader column={column} title="Code" />,
      cell: ({ row }) => <span className="font-mono text-sm">{row.original.code}</span>, size: 120 },
    { accessorKey: "name", header: ({ column }) => <DataTableColumnHeader column={column} title="Name" />,
      cell: ({ row }) => <span className="font-semibold">{row.original.name}</span>, size: 220 },
    { accessorKey: "address", header: ({ column }) => <DataTableColumnHeader column={column} title="Address" />,
      cell: ({ row }) => row.original.address ?? "—", size: 300 },
    { accessorKey: "isActive", header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
      cell: ({ row }) => <Badge variant={row.original.isActive ? "success" : "secondary"}><Message text={row.original.isActive ? "Active" : "Inactive"} /></Badge>, size: 110 },
    { id: "actions", header: () => <div className="text-right"><Message text="Actions" /></div>, enableSorting: false, enableHiding: false, size: 90,
      cell: ({ row: { original: branch } }) => <div className="flex justify-end"><RowActions name={branch.name} disabled={busy}>
        {can(employee, "branch.update") && <DropdownMenuItem onSelect={() => { setError(""); setAssignment(null); setEditor(branch); }}><Pencil /><Message text="Edit branch" /></DropdownMenuItem>}
        {can(employee, "branch.assign") && <DropdownMenuItem onSelect={() => assign(branch)}><Users /><Message text="Assign employees" /></DropdownMenuItem>}
      </RowActions></div> },
  ], [employee, busy, assign]);

  return <section className="max-w-7xl space-y-5">
    <PageHeader title={<Message text="Branches" />}>
      {can(employee, "branch.create") && <Button disabled={busy} onClick={() => { setError(""); setEditor("new"); setAssignment(null); }}>
        <Plus aria-hidden="true" /><Message text="Add branch" />
      </Button>}
    </PageHeader>
    {error && !editor && !assignment && <Alert variant="destructive" role="alert">{error}</Alert>}
    <DataTable<Branch, unknown> getColumns={getColumns} fetchDataFn={fetchDataFn} idField="id" initialData={initialData}
      refreshKey={version} pageSizeOptions={[10, 25, 50]} exportConfig={{ entityName: "branches", columnMapping: {}, columnWidths: [], headers: [], enableCsv: false, enableExcel: false }}
      config={{ columnResizingTableId: "luypos-branches", enableRowSelection: false, enableDateFilter: false, enableExport: false,
        enableUrlState: false, enableColumnFilters: false, defaultPageSize: 10, searchPlaceholder: "Search branches..." }} />
    {editor && <Dialog open onOpenChange={open => { if (!open && !busy) { setEditor(null); setError(""); } }}>
      <DialogContent showCloseButton={false} aria-describedby={undefined} className="sm:max-w-xl">
        <DialogTitle><Message text={editing ? "Edit branch" : "Add branch"} /></DialogTitle>
        <form key={editing?.id ?? "new"} onSubmit={save} className="space-y-4">
          <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1 text-sm"><Message text="Code" /><Input name="code" required maxLength={32}
              pattern="[A-Za-z0-9][A-Za-z0-9_\x2D]{0,31}" defaultValue={editing?.code} /></label>
            <label className="grid gap-1 text-sm"><Message text="Name" /><Input name="name" required maxLength={120} defaultValue={editing?.name} /></label>
            <label className="grid gap-1 text-sm sm:col-span-2"><Message text="Address" /><Input name="address" maxLength={255} defaultValue={editing?.address ?? ""} /></label>
            <label className="flex items-center gap-2 text-sm"><Checkbox name="active" defaultChecked={editing?.isActive ?? true} disabled={editing?.id === 1} /><Message text="Active" /></label>
          </fieldset>
          {error && <Alert variant="destructive" role="alert">{error}</Alert>}
          <DialogFooter><Button type="button" variant="outline" disabled={busy} onClick={() => { setEditor(null); setError(""); }}><Message text="Cancel" /></Button>
            <Button disabled={busy} type="submit"><Message text="Save" /></Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>}
    {assignment && <AssignmentDialog key={assignment.branch.id} branch={assignment.branch} data={assignment.data} busy={busy} error={error}
      onClose={() => { setAssignment(null); setError(""); }} onSave={saveAssignments} />}
  </section>;
}

function AssignmentDialog({ branch, data, busy, error, onClose, onSave }: {
  branch: Branch; data: BranchAssignments; busy: boolean; error: string; onClose: () => void; onSave: (ids: number[]) => void;
}) {
  const t = useMessages();
  const [selected, setSelected] = useState(data.employeeIds);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "assigned" | "unassigned">("all");
  const visible = visibleBranchEmployees(data.employees, selected, search, filter);
  const visibleIds = visible.map(person => person.id);
  const checked = visibleIds.filter(id => selected.includes(id)).length;
  const allChecked = visibleIds.length > 0 && checked === visibleIds.length;
  const overLimit = selected.length > 500;

  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <DialogContent showCloseButton={false} className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
      <DialogTitle><Message text="Assign employees" /> · {branch.name}</DialogTitle>
      <DialogDescription><Message text="Choose employees who can access this branch." /></DialogDescription>
      <form onSubmit={event => { event.preventDefault(); if (!overLimit) onSave(selected); }} className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-36 flex-1"><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} disabled={busy} onChange={event => setSearch(event.target.value)} placeholder={t("Search employees...")} aria-label={t("Search employees...")} className="pl-9" /></div>
          <Badge variant="secondary">{t("{count} selected", { count: selected.length })}</Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          {([["all", "All employees"], ["assigned", "Assigned"], ["unassigned", "Unassigned"]] as const).map(([value, label]) =>
            <Button key={value} type="button" disabled={busy} size="sm" variant={filter === value ? "default" : "outline"} aria-pressed={filter === value} onClick={() => setFilter(value)}><Message text={label} /></Button>)}
        </div>
        <fieldset disabled={busy} className="overflow-hidden rounded-lg border">
          <label className="flex items-center gap-3 border-b bg-muted/50 px-3 py-3 text-sm font-medium">
            <Checkbox disabled={!visible.length} checked={allChecked ? true : checked > 0 ? "indeterminate" : false}
              onCheckedChange={value => setSelected(ids => updateEmployeeSelection(ids, visibleIds, value === true))} />
            <Message text="Select all visible" /><span className="ml-auto text-xs text-muted-foreground">{visible.length}</span>
          </label>
          <div className="max-h-[min(36dvh,18rem)] divide-y overflow-y-auto">
            {visible.map(person => <label key={person.id} className="flex cursor-pointer items-center gap-3 px-3 py-3 text-sm hover:bg-muted/40">
              <Checkbox checked={selected.includes(person.id)} onCheckedChange={value => setSelected(ids => updateEmployeeSelection(ids, [person.id], value === true))} />
              <span className="min-w-0 flex-1 break-all font-medium">{person.displayName || person.displayNameEn || person.username}{(person.displayName || person.displayNameEn) && <span className="block text-xs font-normal text-muted-foreground">{person.displayNameEn ? person.displayNameEn + " · " : ""}@{person.username}</span>}</span>
              <Badge variant={person.enabled ? "success" : "secondary"}><Message text={person.enabled ? "Active" : "Inactive"} /></Badge>
            </label>)}
            {!visible.length && <p className="px-3 py-6 text-center text-sm text-muted-foreground"><Message text={data.employees.length ? "No matching employees." : "There are no eligible employees."} /></p>}
          </div>
        </fieldset>
        {overLimit && <Alert variant="destructive"><Message text="Select at most 500 employees." /></Alert>}
        {error && <Alert variant="destructive" role="alert">{error}</Alert>}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}><Message text="Cancel" /></Button>
          <Button type="submit" disabled={busy || overLimit}><Message text="Save assignments" /></Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
