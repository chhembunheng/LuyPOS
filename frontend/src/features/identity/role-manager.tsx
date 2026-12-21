"use client";

import { Message } from "@/features/preferences/provider";
import axios from "axios";
import { Eye, Pencil, Plus } from "lucide-react";
import { RowActions } from "@/components/row-actions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api-error";
import { assignablePermissions, disabledPurchasing, type CapabilityNode, type Role } from "./role-types";

export function RoleManager({ roles, catalog }: { roles: Role[]; catalog: CapabilityNode[] }) {
  const router = useRouter();
  const [editor, setEditor] = useState<Role | "new" | null>(null);
  const [message, setMessage] = useState("");
  const disabled = disabledPurchasing(catalog);
  return (
    <section className="max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold"><Message text="Roles and permissions" /></h1>
        <Button onClick={() => { setMessage(""); setEditor("new"); }}><Plus aria-hidden="true" /> <Message text="Add role" /></Button>
      </div>
      {message && <Alert className="mt-4" variant="success" role="status">{message}</Alert>}
      {disabled.length > 0 && <EnablePurchasing catalog={disabled} onEnabled={() => {
        setMessage("Selected purchasing permissions enabled.");
        router.refresh();
      }} />}
      <ul className="my-5 divide-y divide-border rounded-lg border border-border bg-card">
        {roles.map((role) => (
          <li key={role.code} className="flex items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="font-semibold">{role.name}</p>
              <p className="text-sm text-muted-foreground">{role.permissions.length} <Message text="permissions" />{role.isBuiltIn ? " · Built-in" : ""}</p>
            </div>
            <RowActions name={role.name}>
              <DropdownMenuItem onSelect={() => { setMessage(""); setEditor(role); }}>
                {role.isBuiltIn ? <Eye aria-hidden="true" /> : <Pencil aria-hidden="true" />}
                <Message text={role.isBuiltIn ? "View permissions" : "Edit permissions"} />
              </DropdownMenuItem>
            </RowActions>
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
    <form className="rounded-lg border border-border bg-card p-5" onSubmit={submit}>
      <h2 className="text-lg font-semibold">{role?.name ?? "New role"}</h2>
      {!readOnly && (
        <label className="my-4 grid max-w-sm gap-2 text-sm font-medium"><Message text="Role name" />
          <Input value={name} onChange={(event) => setName(event.target.value)}
            minLength={2} maxLength={100} required disabled={busy} />
        </label>
      )}
      <fieldset disabled={busy || readOnly} className="my-4 grid gap-3">
        <legend className="mb-3 font-medium"><Message text="Module and page access" /></legend>
        {catalog.map((node) => (
          <details key={node.label} className="rounded-md border border-border px-3 py-2" open>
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
        {!readOnly && <Button type="submit" disabled={busy}><Message text={busy ? "Saving…" : "Save role"} /></Button>}
        <Button type="button" onClick={onClose} variant="outline" disabled={busy}><Message text={readOnly ? "Close" : "Cancel"} /></Button>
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
          {!node.canAssign && <span className="text-xs text-muted-foreground">{node.isEnabled === false ? "Disabled" : "Owner only"}</span>}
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

function EnablePurchasing({ catalog, onEnabled }: { catalog: CapabilityNode[]; onEnabled: () => void }) {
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
    <h2 className="font-semibold"><Message text="Enable purchasing permissions" /></h2>
    {error && <Alert variant="destructive" role="alert">{error}</Alert>}
    <fieldset className="grid gap-1 sm:grid-cols-2" disabled={busy}>
      {catalog.map(node => <label className="flex items-center gap-2 text-sm" key={node.permission}>
        <input type="checkbox" name="enable" value={node.permission ?? ""} />{node.permission}
      </label>)}
    </fieldset>
    <Button type="submit" disabled={busy}><Message text="Enable selected" /></Button>
  </form>;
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
