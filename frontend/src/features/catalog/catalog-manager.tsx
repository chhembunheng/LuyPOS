"use client";

import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { can, type EmployeeSession } from "@/features/identity/access";
import { getApiErrorMessage } from "@/lib/api-error";
import { selectStyle } from "./catalog-fields";
import type { CatalogPage } from "./types";

type Editor<T> = { item?: T };
type Notice = { text: string; error: boolean };

export type CatalogScreenData<T> = { session: EmployeeSession; result: CatalogPage<T>; query: string };

export function CatalogManager<T extends { id: number; name: string; isActive: boolean }>({
  session, result, query, title, itemLabel, path, resource, permission, headers, cells,
  renderFields, toPayload, extraActions, filters, scope,
}: CatalogScreenData<T> & {
  title: string; itemLabel: string; path: string; resource: string; permission: string;
  headers: string[]; cells: (row: T) => ReactNode[];
  renderFields: (item?: T) => ReactNode; toPayload: (form: FormData) => object;
  extraActions?: (item: T) => ReactNode; filters?: ReactNode; scope?: { key: string; value: number };
}) {
  const router = useRouter();
  const [editor, setEditor] = useState<Editor<T> | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      setEditor(null);
      setNotice({ text: message, error: false });
      router.refresh();
    } catch (error) {
      setNotice({ text: getApiErrorMessage(error, `Unable to save the ${itemLabel}.`), error: true });
    } finally {
      setBusy(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    const data = toPayload(new FormData(event.currentTarget));
    const target = `/api/restaurant/${resource}`;
    void run(() => editor.item ? axios.put(`${target}/${editor.item.id}`, data) : axios.post(target, data),
      `${itemLabel[0].toUpperCase()}${itemLabel.slice(1)} saved.`);
  }

  function remove(item: T) {
    if (!window.confirm(`Delete ${item.name}?`)) return;
    void run(() => axios.delete(`/api/restaurant/${resource}/${item.id}`), `${item.name} was deleted.`);
  }

  const params = new URLSearchParams(query);
  if (scope) params.set(scope.key, String(scope.value));
  function pageLink(page: number) {
    const target = new URLSearchParams(params);
    target.set("page", String(page));
    return `${path}?${target}`;
  }

  return (
    <section className="max-w-6xl">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">{title}</h1>
        {can(session, `${permission}.create`) &&
          <Button disabled={busy} onClick={() => { setNotice(null); setEditor({}); }}>Add {itemLabel}</Button>}
      </header>
      <form action={path} className="my-5 flex flex-wrap items-end gap-3" key={query}>
        {scope && <input type="hidden" name={scope.key} value={scope.value} />}
        <label className="grid gap-1 text-sm font-medium">Search
          <Input name="search" type="search" placeholder={`Search ${title.toLowerCase()}`} maxLength={100}
            defaultValue={params.get("search") ?? ""} />
        </label>
        <label className="grid gap-1 text-sm font-medium">Availability
          <select name="active" className={selectStyle} defaultValue={params.get("active") ?? ""}>
            <option value="">All</option><option value="true">Available</option><option value="false">Unavailable</option>
          </select>
        </label>
        {filters}
        <Button variant="outline" type="submit">Filter</Button>
      </form>

      {editor && (
        <form onSubmit={save} className="my-5 rounded-lg border border-slate-200 bg-white p-5"
          key={editor.item?.id ?? "create"}>
          <h2 className="text-lg font-semibold">{editor.item ? `Edit ${editor.item.name}` : `Add ${itemLabel}`}</h2>
          <fieldset disabled={busy} className="mt-4 grid gap-4 sm:grid-cols-2">
            {renderFields(editor.item)}
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit">{busy ? "Saving…" : "Save"}</Button>
              <Button type="button" variant="outline" onClick={() => setEditor(null)}>Cancel</Button>
            </div>
          </fieldset>
        </form>
      )}
      {notice && <Alert className="mb-4" role={notice.error ? "alert" : "status"} variant={notice.error ? "destructive" : "success"}>{notice.text}</Alert>}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50">
            <tr>{[...headers, "Availability", "Actions"].map((header) => <th key={header} scope="col" className="px-4 py-3">{header}</th>)}</tr>
          </thead>
          <tbody>
            {result.items.map((item) => (
              <tr key={item.id} className="border-t border-slate-200">
                {cells(item).map((cell, index) => <td key={headers[index]} className="px-4 py-3">{cell}</td>)}
                <td className="px-4 py-3">{item.isActive ? "Available" : "Unavailable"}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {can(session, `${permission}.update`) &&
                      <Button variant="ghost" size="sm" disabled={busy} onClick={() => { setNotice(null); setEditor({ item }); }}>Edit</Button>}
                    {extraActions?.(item)}
                    {can(session, `${permission}.delete`) &&
                      <Button variant="outline" size="sm" disabled={busy} onClick={() => remove(item)}>Delete</Button>}
                  </div>
                </td>
              </tr>
            ))}
            {result.items.length === 0 && <tr><td colSpan={headers.length + 2} className="px-4 py-6">No matching records.</td></tr>}
          </tbody>
        </table>
      </div>
      {(result.page > 1 || result.total > result.page * result.pageSize) && (
        <nav className="mt-4 flex gap-4 text-sm" aria-label={`${title} pages`}>
          {result.page > 1 && <Link className="underline" href={pageLink(result.page - 1)}>Previous</Link>}
          <span>Page {result.page}</span>
          {result.total > result.page * result.pageSize && <Link className="underline" href={pageLink(result.page + 1)}>Next</Link>}
        </nav>
      )}
    </section>
  );
}
