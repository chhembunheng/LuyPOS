"use client";

import type { ColumnDef } from "@tanstack/react-table";
import axios from "axios";
import { MoreHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, type FormEvent } from "react";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { DataTable, type DataFetchParams } from "@/components/data-table/data-table";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api-error";
import { fetchPagedResource, toDataFetchResult } from "@/lib/data-table-adapter";
import { can, type EmployeeSession } from "./access";
import { applyPresets, type Employee, type EmployeePage, type PermissionOptions } from "./employee-types";

type Editor = { mode: "create" } | { mode: "profile" | "access"; employee: Employee };

export function EmployeeManager({ session, employees, search, options }: {
  session: EmployeeSession; employees: EmployeePage; search: string; options: PermissionOptions | null;
}) {
  const router = useRouter();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [mutationVersion, setMutationVersion] = useState(0);
  const owner = session.role === "OWNER";

  const run = useCallback(async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      setNotice({ text: success, error: false });
      setEditor(null);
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
      cell: ({ row }) => <span className="font-medium">{row.original.username}</span>,
      size: 180,
    },
    {
      accessorKey: "email",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Email" />,
      size: 240,
    },
    {
      id: "roleName",
      accessorFn: (row) => row.roleName ?? row.role ?? "Legacy",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Role" />,
      cell: ({ row }) => row.original.roleName ?? row.original.role ?? "Legacy",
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
      header: () => <div className="text-right">Actions</div>,
      cell: ({ row }) => {
        const employee = row.original;
        const staffTarget = employee.role && employee.role !== "OWNER";
        const mayEdit = owner || (staffTarget && can(session, "staff.update"));
        const mayToggle = owner ? employee.role !== null : staffTarget && employee.enabled && can(session, "staff.deactivate");
        if (!mayEdit && !owner && !mayToggle) return null;

        return (
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${employee.username}`}>
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                {mayEdit && (
                  <DropdownMenuItem
                    disabled={busy}
                    onClick={() => { setNotice(null); setEditor({ mode: "profile", employee }); }}
                  >
                    Edit profile
                  </DropdownMenuItem>
                )}
                {owner && (
                  <DropdownMenuItem
                    disabled={busy}
                    onClick={() => { setNotice(null); setEditor({ mode: "access", employee }); }}
                  >
                    {employee.role ? "Manage access" : "Enroll employee"}
                  </DropdownMenuItem>
                )}
                {mayToggle && (
                  <>
                    {(mayEdit || owner) && <DropdownMenuSeparator />}
                    <DropdownMenuItem
                      variant={employee.enabled ? "destructive" : "default"}
                      disabled={busy || employee.id === session.id}
                      onClick={() => {
                        if (employee.enabled && !window.confirm(`Deactivate ${employee.username}?`)) return;
                        void run(
                          () => axios.put(`/api/restaurant/employees/${employee.id}/status`, { enabled: !employee.enabled }),
                          employee.enabled ? "Employee deactivated." : "Employee enabled.",
                        );
                      }}
                    >
                      {employee.enabled ? "Deactivate" : "Enable"}
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
      enableSorting: false,
      enableHiding: false,
    },
  ], [busy, owner, run, session]);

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
      roleName: row.roleName ?? row.role ?? "Legacy",
      status: !row.role ? "Pending enrollment" : row.enabled ? "Active" : "Inactive",
    }),
    enableCsv: true,
    enableExcel: true,
  }), []);

  return (
    <section className="max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">Employees</h1>
        {owner && <Button disabled={busy} onClick={() => { setNotice(null); setEditor({ mode: "create" }); }}>Add employee</Button>}
      </div>
      {editor && (
        <EmployeeEditor key={editor.mode === "create" ? "create" : `${editor.mode}-${editor.employee.id}`}
          editor={editor} options={options} busy={busy} onCancel={() => setEditor(null)} onSave={run} />
      )}
      {notice && (
        <Alert role={notice.error ? "alert" : "status"} variant={notice.error ? "destructive" : "success"}>{notice.text}</Alert>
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

function EmployeeEditor({ editor, options, busy, onCancel, onSave }: {
  editor: Editor; options: PermissionOptions | null; busy: boolean; onCancel: () => void;
  onSave: (action: () => Promise<unknown>, message: string) => Promise<void>;
}) {
  const employee = editor.mode === "create" ? null : editor.employee;
  const [role, setRole] = useState(employee?.role ?? "STAFF");
  const [grants, setGrants] = useState(employee?.permissions ?? []);
  const [exclusions, setExclusions] = useState(employee?.excludedPermissions ?? []);
  const [selectedPresets, setSelectedPresets] = useState<string[]>([]);
  const profileFields = editor.mode !== "access";
  const passwordField = editor.mode !== "profile";
  const title = editor.mode === "create" ? "Add employee"
    : editor.mode === "profile" ? `Edit ${employee?.username}` : `Access for ${employee?.username}`;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const profile = { username: form.get("username"), email: form.get("email") };
    const permissions = role !== "OWNER" ? grants : [];
    const excludedPermissions = role !== "OWNER" ? exclusions : [];
    const password = form.get("password") || null;
    const base = "/api/restaurant/employees";
    if (editor.mode === "create")
      return void onSave(() => axios.post(base, { ...profile, role, password, permissions, excludedPermissions }), "Employee created.");
    if (editor.mode === "profile")
      return void onSave(() => axios.put(`${base}/${editor.employee.id}`, profile), "Employee updated.");
    return void onSave(() => axios.put(`${base}/${editor.employee.id}/access`, {
      newPassword: password, role, permissions, excludedPermissions,
    }), "Employee access saved.");
  }

  return (
    <form onSubmit={submit} className="my-5 rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      <fieldset disabled={busy} className="mt-4 grid gap-4 sm:grid-cols-2">
        {profileFields && (
          <>
            <label className="grid gap-1 text-sm">Username
              <Input name="username" defaultValue={employee?.username} required minLength={2} maxLength={100} />
            </label>
            <label className="grid gap-1 text-sm">Email
              <Input name="email" type="email" defaultValue={employee?.email} required maxLength={100} />
            </label>
          </>
        )}
        {passwordField && options && (
          <label className="grid gap-1 text-sm">Role
            <select className="h-11 rounded-md border border-slate-300 px-3" value={role}
              onChange={(event) => setRole(event.target.value)}>
              {options.roles.map((option) => <option key={option.code} value={option.code}>{option.name}</option>)}
            </select>
          </label>
        )}
        {passwordField && (
          <label className="grid gap-1 text-sm">{employee?.role ? "New password (optional)" : "Initial password"}
            <Input name="password" type="password" autoComplete="new-password" required={!employee?.role} minLength={12} maxLength={128} />
          </label>
        )}
        {passwordField && role !== "OWNER" && options && (
          <div className="grid gap-4 sm:col-span-2">
            <fieldset className="rounded-md border border-slate-200 p-3">
              <legend className="px-1 text-sm font-medium">Permission presets</legend>
              <div className="mb-3 flex flex-wrap gap-x-4 gap-y-2">
                {Object.keys(options.presets).map((preset) => (
                  <label key={preset} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={selectedPresets.includes(preset)} onChange={(event) => setSelectedPresets((prior) =>
                      event.target.checked ? [...prior, preset] : prior.filter((item) => item !== preset))} />{preset}
                  </label>
                ))}
              </div>
              <Button type="button" variant="outline" size="sm" disabled={!selectedPresets.length}
                onClick={() => {
                  setGrants(applyPresets(grants, selectedPresets, options.presets).filter((code) => !exclusions.includes(code)));
                  setSelectedPresets([]);
                }}>Apply presets</Button>
            </fieldset>
            <fieldset className="grid gap-2 rounded-md border border-slate-200 p-3 sm:grid-cols-2 lg:grid-cols-3">
              <legend className="px-1 text-sm font-medium">Individual permissions</legend>
              {options.permissions.map((permission) => (
                <label key={permission} className="grid gap-1 text-sm">
                  {permission.split(".").join(" · ")}
                  <select className="rounded border border-slate-300 bg-white p-1"
                    value={grants.includes(permission) ? "allow" : exclusions.includes(permission) ? "deny" : "inherit"}
                    onChange={(event) => {
                      const value = event.target.value;
                      setGrants((prior) => value === "allow" ? [...prior, permission] : prior.filter((item) => item !== permission));
                      setExclusions((prior) => value === "deny" ? [...prior, permission] : prior.filter((item) => item !== permission));
                    }}>
                    <option value="inherit">Use role</option><option value="allow">Allow</option><option value="deny">Deny</option>
                  </select>
                </label>
              ))}
            </fieldset>
          </div>
        )}
        <div className="flex gap-2 sm:col-span-2">
          <Button type="submit">{busy ? "Saving…" : "Save employee"}</Button>
          <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        </div>
      </fieldset>
    </form>
  );
}
