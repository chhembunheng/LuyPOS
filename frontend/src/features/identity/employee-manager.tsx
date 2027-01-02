"use client";

import { PageHeader } from "@/components/page-header";
import { toast } from "sonner";

import { Message, useMessages } from "@/features/preferences/provider";
import { Checkbox } from "@/components/ui/checkbox";
import type { ColumnDef } from "@tanstack/react-table";
import axios from "axios";
import { Pencil, Plus, Shield, UserCheck, UserX } from "lucide-react";
import { ConfirmActionDialog, type ActionConfirmation } from "@/components/confirm-action-dialog";
import { RowActions } from "@/components/row-actions";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, type FormEvent } from "react";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { DataTable, type DataFetchParams } from "@/components/data-table/data-table";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api-error";
import { fetchPagedResource, toDataFetchResult } from "@/lib/data-table-adapter";
import { can, type EmployeeSession } from "./access";
import { minimumPasswordLength, maximumPasswordLength } from "./account-routes";
import { employeeRolesAccess, type Employee, type EmployeePage, type PermissionOptions } from "./employee-types";

type Editor = { mode: "create" } | { mode: "profile" | "access"; employee: Employee };

export function EmployeeManager({ session, employees, search, options }: {
  session: EmployeeSession; employees: EmployeePage; search: string; options: PermissionOptions | null;
}) {
  const router = useRouter();
  const t = useMessages();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<ActionConfirmation | null>(null);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [mutationVersion, setMutationVersion] = useState(0);
  const owner = session.role === "OWNER";

  const run = useCallback(async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      toast.success(success);
      setEditor(null);
      setConfirmation(null);
      setMutationVersion((v) => v + 1);
      router.refresh();
    } catch (error) {
      setNotice({ text: getApiErrorMessage(error, "Unable to save employee changes."), error: true });
    } finally {
      setBusy(false);
    }
  }, [router]);

  const initialData = useMemo(
    () => toDataFetchResult(employees, employees.pageSize || 25),
    [employees],
  );

  const fetchDataFn = useCallback(
    (params: DataFetchParams) =>
      fetchPagedResource<Employee>("/api/restaurant/employees", params, {
        fallbackPageSize: employees.pageSize || 25,
      }),
    [employees.pageSize],
  );

  const getColumns = useCallback((): ColumnDef<Employee, unknown>[] => [
    {
      accessorKey: "username",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Employee" />,
      cell: ({ row }) => <div><span className="font-medium">{row.original.displayName || row.original.displayNameEn || row.original.username}</span>{(row.original.displayName || row.original.displayNameEn) && <span className="block text-xs text-muted-foreground">{row.original.displayNameEn ? row.original.displayNameEn + " · " : ""}@{row.original.username}</span>}</div>,
      size: 180,
    },
    {
      accessorKey: "email",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Email" />,
      size: 240,
    },
    {
      id: "roleName",
      accessorFn: (row) => row.roleNamesKh?.join(", ") || row.roleNames?.join(", ") || row.roleName || row.role || "Legacy",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Roles" />,
      cell: ({ row }) => <div><span>{row.original.roleNamesKh?.join(", ") || row.original.roleNames?.join(", ") || row.original.roleName || row.original.role || "Legacy"}</span>{row.original.roleNamesKh?.join(", ") !== row.original.roleNames?.join(", ") && <span className="block text-xs text-muted-foreground">{row.original.roleNames?.join(", ")}</span>}</div>,
      size: 160,
    },
    {
      id: "status",
      accessorFn: (row) => (!row.role ? "Pending enrollment" : row.enabled ? "Active" : "Inactive"),
      header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
      cell: ({ row }) => {
        const employee = row.original;
        const label = !employee.role ? "Pending enrollment" : employee.enabled ? "Active" : "Inactive";
        const variant = !employee.role ? "warning" : employee.enabled ? "success" : "secondary";
        return <Badge variant={variant}>{label}</Badge>;
      },
    },
    {
      id: "actions",
      header: () => <div className="text-right"><Message text="Actions" /></div>,
      cell: ({ row }) => {
        const employee = row.original;
        const staffTarget = employee.role && employee.role !== "OWNER";
        const mayEdit = owner || (staffTarget && can(session, "staff.update"));
        const mayToggle = owner ? employee.role !== null : staffTarget && employee.enabled && can(session, "staff.deactivate");
        if (!mayEdit && !owner && !mayToggle) return null;

        return (
          <div className="flex justify-end">
            <RowActions name={employee.username} disabled={busy}>
              {mayEdit && <DropdownMenuItem onSelect={() => { setNotice(null); setEditor({ mode: "profile", employee }); }}>
                <Pencil aria-hidden="true" /> <Message text="Edit profile" />
              </DropdownMenuItem>}
              {owner && <DropdownMenuItem onSelect={() => { setNotice(null); setEditor({ mode: "access", employee }); }}>
                <Shield aria-hidden="true" /> <Message text={employee.role ? "Manage access" : "Enroll employee"} />
              </DropdownMenuItem>}
              {mayToggle && <>
                {(mayEdit || owner) && <DropdownMenuSeparator />}
                <DropdownMenuItem variant={employee.enabled ? "destructive" : "default"} disabled={employee.id === session.id}
                  onSelect={() => {
                    const toggle = () => void run(
                      () => axios.put(`/api/restaurant/employees/${employee.id}/status`, { enabled: !employee.enabled }),
                      t(employee.enabled ? "Employee deactivated." : "Employee enabled."),
                    );
                    if (!employee.enabled) {
                      toggle();
                      return;
                    }
                    setNotice(null);
                    setConfirmation({
                      title: `Deactivate ${employee.username}?`,
                      description: "This employee will lose access. An owner can enable the account again.",
                      label: "Deactivate employee",
                      confirm: toggle,
                    });
                  }}>
                  {employee.enabled ? <UserX aria-hidden="true" /> : <UserCheck aria-hidden="true" />}
                  <Message text={employee.enabled ? "Deactivate" : "Enable"} />
                </DropdownMenuItem>
              </>}
            </RowActions>
          </div>
        );
      },
      enableSorting: false,
      enableHiding: false,
    },
  ], [busy, owner, run, session, t]);

  const exportConfig = useMemo(() => ({
    entityName: "employees",
    columnMapping: {
      username: "Employee",
      email: "Email",
      roleName: "Role",
      status: "Status",
    },
    columnWidths: [{ wch: 22 }, { wch: 28 }, { wch: 18 }, { wch: 18 }],
    headers: ["username", "email", "roleName", "status"],
    transformFunction: (row: Employee) => ({
      username: row.username,
      email: row.email,
      roleName: row.roleNamesKh?.join(", ") || row.roleNames?.join(", ") || row.roleName || row.role || "Legacy",
      status: !row.role ? "Pending enrollment" : row.enabled ? "Active" : "Inactive",
    }),
    enableCsv: true,
    enableExcel: true,
  }), []);

  return (
    <section className="max-w-7xl space-y-5">
      <PageHeader title={<Message text="Employees" />}>
        {owner && <Button disabled={busy} onClick={() => { setNotice(null); setEditor({ mode: "create" }); }}><Plus aria-hidden="true" /> <Message text="Add employee" /></Button>}
      </PageHeader>
      {editor && (
        <EmployeeEditor key={editor.mode === "create" ? "create" : `${editor.mode}-${editor.employee.id}`}
          editor={editor} options={options} busy={busy} error={notice?.error ? notice.text : undefined}
          onCancel={() => { setEditor(null); setNotice(null); }} onSave={run} />
      )}
      <ConfirmActionDialog confirmation={confirmation} busy={busy}
        error={notice?.error ? notice.text : undefined} onClose={() => setConfirmation(null)} />
      {notice && !confirmation && !editor && (
        <Alert role="alert" variant="destructive">{notice.text}</Alert>
      )}
      <DataTable<Employee, unknown>
        getColumns={getColumns}
        fetchDataFn={fetchDataFn}
        exportConfig={exportConfig}
        idField="id"
        initialData={initialData}
        initialPage={employees.page}
        initialPageSize={employees.pageSize || 25}
        initialSearch={search}
        refreshKey={mutationVersion}
        pageSizeOptions={[10, 25, 50, 100]}
        config={{
          columnResizingTableId: "luypos-employees",
          enableRowSelection: false,
          enableDateFilter: false,
          enableKeyboardNavigation: true,
          manualSorting: false,
          defaultPageSize: employees.pageSize || 25,
          searchPlaceholder: "Search by username or email...",
        }}
      />
    </section>
  );
}

function EmployeeEditor({ editor, options, busy, error, onCancel, onSave }: {
  editor: Editor; options: PermissionOptions | null; busy: boolean; error?: string; onCancel: () => void;
  onSave: (action: () => Promise<unknown>, message: string) => Promise<void>;
}) {
  const t = useMessages();
  const employee = editor.mode === "create" ? null : editor.employee;
  const [roles, setRoles] = useState<string[]>(employee?.roles?.length ? employee.roles : employee?.role ? [employee.role]
    : options?.roles.some(option => option.code === "STAFF") ? ["STAFF"] : []);
  const profileFields = editor.mode !== "access";
  const passwordField = editor.mode !== "profile";
  const title = editor.mode === "create" ? t("Add employee")
    : editor.mode === "profile" ? `${t("Edit")} ${employee?.username}` : `${t("Manage access")} · ${employee?.username}`;
  const hasOverrides = Boolean(employee?.permissions.length || employee?.excludedPermissions.length);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (passwordField && roles.length === 0) return;
    const form = new FormData(event.currentTarget);
    const profile = { username: form.get("username"), email: form.get("email") };
    const password = form.get("password") || null;
    const base = "/api/restaurant/employees";
    if (editor.mode === "create")
      return void onSave(() => axios.post(base, { ...profile, password, ...employeeRolesAccess(roles) }), t("Employee created."));
    if (editor.mode === "profile")
      return void onSave(() => axios.put(`${base}/${editor.employee.id}`, profile), t("Employee updated."));
    return void onSave(() => axios.put(`${base}/${editor.employee.id}/access`, {
      newPassword: password, ...employeeRolesAccess(roles),
    }), t("Employee access saved."));
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) onCancel(); }}>
    <DialogContent showCloseButton={false} aria-describedby={undefined} className="sm:max-w-xl">
    <form onSubmit={submit} className="space-y-4">
      <DialogTitle>{title}</DialogTitle>
      <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
        {profileFields && (
          <>
            <label className="grid gap-1 text-sm"><Message text="Username" />
              <Input name="username" defaultValue={employee?.username} required minLength={2} maxLength={100} />
            </label>
            <label className="grid gap-1 text-sm"><Message text="Email" />
              <Input name="email" type="email" defaultValue={employee?.email} required maxLength={100} />
            </label>
          </>
        )}
        {passwordField && options && (
          <fieldset className="grid max-h-48 gap-2 overflow-auto rounded-md border p-3 sm:col-span-2">
            <legend className="px-1 text-sm font-medium"><Message text="Roles" /></legend>
            {options.roles.map(option => <label key={option.code} className="flex items-center gap-2 text-sm">
              <Checkbox checked={roles.includes(option.code)} onCheckedChange={checked => setRoles(current => {
                if (!checked) return current.filter(code => code !== option.code);
                if (option.code === "OWNER") return ["OWNER"];
                return [...current.filter(code => code !== "OWNER"), option.code];
              })} />
              {option.nameKh ? option.nameKh + " · " + option.name : option.name}
            </label>)}
          </fieldset>
        )}
        {passwordField && (
          <label className="grid gap-1 text-sm"><Message text={employee?.role ? "New password (optional)" : "Initial password"} />
            <Input name="password" type="password" autoComplete="new-password" required={!employee?.role} minLength={minimumPasswordLength} maxLength={maximumPasswordLength} />
            <span className="text-xs text-muted-foreground"><Message text="Use a password of 8 to 128 characters." /></span>
          </label>
        )}
        {passwordField && <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground sm:col-span-2"><Message text="Employees inherit permissions from their assigned roles." /></p>}
        {passwordField && hasOverrides && <Alert className="border-warning-border bg-warning-surface text-warning sm:col-span-2"><Message text="Saving access will remove existing individual permission overrides." /></Alert>}
        {error && <Alert variant="destructive" role="alert" className="sm:col-span-2">{t(error)}</Alert>}
        <div className="flex justify-end gap-2 border-t pt-4 sm:col-span-2">
          <Button type="button" variant="outline" onClick={onCancel}><Message text="Cancel" /></Button>
          <Button type="submit" disabled={passwordField && roles.length === 0}><Message text={busy ? "Saving…" : "Save employee"} /></Button>
        </div>
      </fieldset>
    </form>
    </DialogContent>
    </Dialog>
  );
}
