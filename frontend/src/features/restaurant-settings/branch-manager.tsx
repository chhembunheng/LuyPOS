"use client";

import axios from "axios";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Message, useMessages } from "@/features/preferences/provider";
import { can, type EmployeeSession } from "@/features/identity/access";
import { getApiErrorMessage } from "@/lib/api-error";

export type Branch = { id: number; code: string; name: string; address: string | null; isActive: boolean };
type Assignments = { employees: { id: number; username: string; enabled: boolean }[]; employeeIds: number[] };
const api = "/api/restaurant/branches";

export function BranchManager({ initial, employee }: { initial: Branch[]; employee: EmployeeSession }) {
  const t = useMessages();
  const router = useRouter();
  const [branches, setBranches] = useState(initial);
  const [editor, setEditor] = useState<Branch | "new" | null>(null);
  const [assignment, setAssignment] = useState<{ branch: Branch; data: Assignments } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const editing = editor && editor !== "new" ? editor : undefined;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await action(); }
    catch (failure) { setError(getApiErrorMessage(failure, t("Unable to save branch changes."))); }
    finally { setBusy(false); }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const input = { code: String(fields.get("code")).trim(), name: String(fields.get("name")).trim(),
      address: String(fields.get("address")).trim() || null, isActive: fields.get("active") === "on" };
    void run(async () => {
      const { data } = editing ? await axios.put<Branch>(`${api}/${editing.id}`, input) : await axios.post<Branch>(api, input);
      setBranches(current => editing ? current.map(branch => branch.id === data.id ? data : branch) : [...current, data]);
      setEditor(null);
      toast.success(t("Branch saved."));
      router.refresh();
    });
  }

  function assign(branch: Branch) {
    setEditor(null);
    void run(async () => {
      const { data } = await axios.get<Assignments>(`${api}/${branch.id}/employees`);
      setAssignment({ branch, data });
    });
  }

  function saveAssignments(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!assignment) return;
    const ids = new FormData(event.currentTarget).getAll("employee").map(Number);
    void run(async () => {
      await axios.put(`${api}/${assignment.branch.id}/employees`, { employeeIds: ids });
      setAssignment(null);
      toast.success(t("Branch assignments saved."));
    });
  }

  return <section className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-semibold"><Message text="Branches" /></h1>
      {can(employee, "branch.create") && <Button disabled={busy} onClick={() => { setEditor("new"); setAssignment(null); }}>
        <Plus aria-hidden="true" /><Message text="Add branch" />
      </Button>}
    </header>
    {error && <Alert variant="destructive" role="alert">{error}</Alert>}
    {editor && <form key={editing?.id ?? "new"} onSubmit={save} className="max-w-2xl space-y-4 rounded-xl border bg-card p-5">
      <h2 className="text-lg font-semibold"><Message text={editing ? "Edit branch" : "Add branch"} /></h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-sm"><Message text="Code" /><Input name="code" required maxLength={32}
          pattern="[A-Za-z0-9][A-Za-z0-9_\x2D]{0,31}" defaultValue={editing?.code} /></label>
        <label className="grid gap-1 text-sm"><Message text="Name" /><Input name="name" required maxLength={120} defaultValue={editing?.name} /></label>
        <label className="grid gap-1 text-sm sm:col-span-2"><Message text="Address" /><Input name="address" maxLength={255} defaultValue={editing?.address ?? ""} /></label>
        <label className="flex items-center gap-2 text-sm"><Checkbox name="active" defaultChecked={editing?.isActive ?? true} /><Message text="Active" /></label>
      </div>
      <div className="flex gap-2"><Button disabled={busy} type="submit"><Message text="Save" /></Button>
        <Button disabled={busy} type="button" variant="outline" onClick={() => setEditor(null)}><Message text="Cancel" /></Button></div>
    </form>}
    {assignment && <form key={assignment.branch.id} className="max-w-2xl rounded-xl border bg-card p-5" onSubmit={saveAssignments}>
      <h2 className="text-lg font-semibold"><Message text="Assign employees" /> · {assignment.branch.name}</h2>
      <fieldset disabled={busy} className="my-4 grid max-h-72 gap-3 overflow-auto">
        {assignment.data.employees.map(person => <label className="flex items-center gap-2 text-sm" key={person.id}>
          <Checkbox name="employee" value={String(person.id)} defaultChecked={assignment.data.employeeIds.includes(person.id)} />
          {person.username}{!person.enabled && <Badge variant="secondary"><Message text="Inactive" /></Badge>}
        </label>)}
        {!assignment.data.employees.length && <Message text="There are no eligible employees." />}
      </fieldset>
      <div className="flex gap-2"><Button disabled={busy} type="submit"><Message text="Save assignments" /></Button>
        <Button disabled={busy} type="button" variant="outline" onClick={() => setAssignment(null)}><Message text="Cancel" /></Button></div>
    </form>}
    <div className="overflow-auto rounded-xl border bg-card">
      <table className="w-full text-left text-sm">
        <thead className="border-b bg-muted/40"><tr>{["Code", "Name", "Address", "Status", "Actions"].map(label =>
          <th key={label} className="p-3 font-medium"><Message text={label} /></th>)}</tr></thead>
        <tbody>{branches.map(branch => <tr className="border-b last:border-0" key={branch.id}>
          <td className="p-3 font-mono">{branch.code}</td><td className="p-3 font-medium">{branch.name}</td>
          <td className="p-3">{branch.address ?? "—"}</td><td className="p-3"><Badge variant={branch.isActive ? "success" : "secondary"}><Message text={branch.isActive ? "Active" : "Inactive"} /></Badge></td>
          <td className="p-3"><div className="flex flex-wrap gap-2">
            {can(employee, "branch.update") && <Button type="button" size="sm" variant="outline" disabled={busy}
              onClick={() => { setEditor(branch); setAssignment(null); }}><Pencil aria-hidden="true" /><Message text="Edit" /></Button>}
            {can(employee, "branch.assign") && <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => assign(branch)}>
              <Users aria-hidden="true" /><Message text="Assign employees" /></Button>}
          </div></td>
        </tr>)}</tbody>
      </table>
    </div>
  </section>;
}
