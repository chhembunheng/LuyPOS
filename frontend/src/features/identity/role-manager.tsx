"use client";

import axios from "axios";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api-error";
import { assignablePermissions, type CapabilityNode, type Role } from "./role-types";

export function RoleManager({ roles, catalog }: { roles: Role[]; catalog: CapabilityNode[] }) {
  const router = useRouter();
  const [editor, setEditor] = useState<Role | "new" | null>(null);
  const [message, setMessage] = useState("");
  return (
    <section className="max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">Roles and permissions</h1>
        <Button onClick={() => { setMessage(""); setEditor("new"); }}>Create role</Button>
      </div>
      {message && <Alert className="mt-4" variant="success" role="status">{message}</Alert>}
      <ul className="my-5 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
        {roles.map((role) => (
          <li key={role.code} className="flex items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="font-semibold">{role.name}</p>
              <p className="text-sm text-slate-600">{role.permissions.length} permissions{role.isBuiltIn ? " · Built-in" : ""}</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => { setMessage(""); setEditor(role); }}>
              {role.isBuiltIn ? "View permissions" : "Edit permissions"}
            </Button>
          </li>
        ))}
      </ul>
      {editor && (
        <RoleEditor key={editor === "new" ? editor : editor.code} role={editor === "new" ? null : editor}
          catalog={catalog} onClose={() => setEditor(null)} onSaved={() => {
            setEditor(null);
            setMessage("Role saved.");
            router.refresh();
          }} />
      )}
    </section>
  );
}

function RoleEditor({ role, catalog, onClose, onSaved }: {
  role: Role | null; catalog: CapabilityNode[]; onClose: () => void; onSaved: () => void;
}) {
  const [name, setName] = useState(role?.name ?? "");
  const [selected, setSelected] = useState(() => new Set(role?.permissions ?? []));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const readOnly = role?.isBuiltIn ?? false;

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
    <form className="rounded-lg border border-slate-200 bg-white p-5" onSubmit={submit}>
      <h2 className="text-lg font-semibold">{role?.name ?? "New role"}</h2>
      {!readOnly && (
        <label className="my-4 grid max-w-sm gap-2 text-sm font-medium">Role name
          <Input value={name} onChange={(event) => setName(event.target.value)}
            minLength={2} maxLength={100} required disabled={busy} />
        </label>
      )}
      <fieldset disabled={busy || readOnly} className="my-4 grid gap-3">
        <legend className="mb-3 font-medium">Module and page access</legend>
        {catalog.map((node) => (
          <details key={node.label} className="rounded-md border border-slate-200 px-3 py-2" open>
            <summary className="cursor-pointer font-semibold">{node.label}</summary>
            {!readOnly && <GroupToggle node={node} selected={selected} toggle={toggle} />}
            <ul className="mt-3 grid gap-2">
              {node.children.map((child) => <Capability key={child.label} node={child} selected={selected} toggle={toggle} />)}
            </ul>
          </details>
        ))}
      </fieldset>
      {error && <Alert className="mb-3" variant="destructive" role="alert">{error}</Alert>}
      <div className="flex gap-2">
        {!readOnly && <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save role"}</Button>}
        <Button type="button" onClick={onClose} variant="outline" disabled={busy}>{readOnly ? "Close" : "Cancel"}</Button>
      </div>
    </form>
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
          <input type="checkbox" checked={selected.has(code)} disabled={!node.canAssign}
            onChange={(event) => toggle([code], event.target.checked)} />
          <span className={node.kind === "PAGE" ? "font-medium" : "capitalize"}>
            {node.label}{node.kind === "PAGE" ? " · View" : ""}
          </span>
          {!node.canAssign && <span className="text-xs text-slate-600">Owner only</span>}
        </label>
      ) : <GroupToggle node={node} selected={selected} toggle={toggle} />}
      {node.children.length > 0 && (
        <ul className="my-1 border-l border-slate-200 pl-3">
          {node.children.map((child) => <Capability key={child.label} node={child} selected={selected} toggle={toggle} />)}
        </ul>
      )}
    </li>
  );
}

function GroupToggle({ node, selected, toggle }: {
  node: CapabilityNode; selected: Set<string>; toggle: (permissions: string[], checked: boolean) => void;
}) {
  const permissions = assignablePermissions(node);
  const checked = permissions.length > 0 && permissions.every((code) => selected.has(code));
  const partial = !checked && permissions.some((code) => selected.has(code));
  return (
    <label className="flex min-h-8 items-center gap-2 text-sm font-medium">
      {permissions.length > 0 && (
        <input type="checkbox" checked={checked} ref={(input) => { if (input) input.indeterminate = partial; }}
          onChange={(event) => toggle(permissions, event.target.checked)} />
      )}
      {node.kind === "MODULE" ? `Select all ${node.label} permissions` : node.label}
    </label>
  );
}
