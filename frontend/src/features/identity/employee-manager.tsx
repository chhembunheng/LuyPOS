"use client";

import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api-error";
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
  const owner = session.role === "OWNER";

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      setNotice({ text: success, error: false });
      setEditor(null);
      router.refresh();
    } catch (error) {
      setNotice({ text: getApiErrorMessage(error, "Unable to save employee changes."), error: true });
    } finally {
      setBusy(false);
    }
  }

  const previousPage = employees.page > 1;
  const nextPage = employees.page * employees.pageSize < employees.total;
  const pageHref = (page: number) => `/employees?${new URLSearchParams({ search, page: String(page) })}`;

  return (
    <section className="max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">Employees</h1>
        {owner && <Button disabled={busy} onClick={() => { setNotice(null); setEditor({ mode: "create" }); }}>Add employee</Button>}
      </div>
      <form action="/employees" className="my-5 flex flex-wrap items-center gap-2">
        <Input name="search" type="search" aria-label="Search employees" placeholder="Search by username or email"
          className="max-w-sm bg-white" maxLength={100} defaultValue={search} />
        <Button variant="outline" type="submit">Search</Button>
        {search && <Link href="/employees" className="px-2 text-sm underline">Clear</Link>}
      </form>
      {editor && (
        <EmployeeEditor key={editor.mode === "create" ? "create" : `${editor.mode}-${editor.employee.id}`}
          editor={editor} options={options} busy={busy} onCancel={() => setEditor(null)} onSave={run} />
      )}
      {notice && (
        <Alert className="my-4" role={notice.error ? "alert" : "status"} variant={notice.error ? "destructive" : "success"}>{notice.text}</Alert>
      )}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full min-w-[44rem] text-left text-sm">
          <thead className="bg-slate-50">
            <tr>{["Employee", "Email", "Role", "Status", "Actions"].map((heading) => <th key={heading} className="px-4 py-3" scope="col">{heading}</th>)}</tr>
          </thead>
          <tbody>
            {employees.items.map((employee) => {
              const staffTarget = employee.role && employee.role !== "OWNER";
              const mayToggle = owner ? employee.role !== null : staffTarget && employee.enabled && can(session, "staff.deactivate");
              return (
                <tr key={employee.id} className="border-t border-slate-200">
                  <th scope="row" className="px-4 py-3 font-medium">{employee.username}</th>
                  <td className="px-4">{employee.email}</td>
                  <td className="px-4">{employee.roleName ?? employee.role ?? "Legacy"}</td>
                  <td className="px-4">{!employee.role ? "Pending enrollment" : employee.enabled ? "Active" : "Inactive"}</td>
                  <td className="px-4 py-2">
                    <div className="flex flex-wrap gap-1">
                      {(owner || (staffTarget && can(session, "staff.update"))) && (
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => { setNotice(null); setEditor({ mode: "profile", employee }); }}>Edit</Button>
                      )}
                      {owner && (
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => { setNotice(null); setEditor({ mode: "access", employee }); }}>
                          {employee.role ? "Access" : "Enroll"}
                        </Button>
                      )}
                      {mayToggle && (
                        <Button size="sm" variant="outline" disabled={busy || employee.id === session.id}
                          onClick={() => {
                            if (employee.enabled && !window.confirm(`Deactivate ${employee.username}?`)) return;
                            void run(() => axios.put(`/api/restaurant/employees/${employee.id}/status`, { enabled: !employee.enabled }),
                              employee.enabled ? "Employee deactivated." : "Employee enabled.");
                          }}>{employee.enabled ? "Deactivate" : "Enable"}</Button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {employees.items.length === 0 && <tr><td colSpan={5} className="px-4 py-6">No matching employees.</td></tr>}
          </tbody>
        </table>
      </div>
      {(previousPage || nextPage) && (
        <nav className="mt-4 flex items-center gap-4 text-sm" aria-label="Employee pages">
          {previousPage && <Link className="underline" href={pageHref(employees.page - 1)}>Previous</Link>}
          <span>Page {employees.page}</span>
          {nextPage && <Link className="underline" href={pageHref(employees.page + 1)}>Next</Link>}
        </nav>
      )}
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
