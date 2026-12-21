"use client";

import type { ColumnDef } from "@tanstack/react-table";
import axios from "axios";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { DataTable, type DataFetchParams } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { can, type EmployeeSession } from "@/features/identity/access";
import { getApiErrorMessage } from "@/lib/api-error";
import { createSelectionColumn, fetchPagedResource, toDataFetchResult } from "@/lib/data-table-adapter";
import { selectStyle } from "./catalog-fields";
import type { CatalogPage } from "./types";

type Editor<T> = { item?: T };
type Notice = { text: string; error: boolean };

export type CatalogScreenData<T> = { session: EmployeeSession; result: CatalogPage<T>; query: string };

export type CatalogExportConfig<T> = {
  entityName: string;
  columnMapping: Record<string, string>;
  columnWidths: Array<{ wch: number }>;
  headers: string[];
  transformFunction?: (row: T) => Record<string, unknown>;
};

export function CatalogManager<T extends { id: number; name: string; isActive: boolean }>({
  session, result, query, title, itemLabel, path, resource, listResource, permission,
  headers, cells, columns: customColumns, exportConfig: customExportConfig,
  renderFields, toPayload, extraActions, filters, scope,
}: CatalogScreenData<T> & {
  title: string; itemLabel: string; path: string; resource: string; listResource?: string; permission: string;
  headers: string[]; cells: (row: T) => ReactNode[];
  columns?: ColumnDef<T, unknown>[];
  exportConfig?: CatalogExportConfig<T>;
  renderFields: (item?: T) => ReactNode; toPayload: (form: FormData) => object;
  extraActions?: (item: T) => ReactNode; filters?: ReactNode; scope?: { key: string; value: number };
}) {
  const router = useRouter();
  const [editor, setEditor] = useState<Editor<T> | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [mutationVersion, setMutationVersion] = useState(0);

  const initialParams = useMemo(() => new URLSearchParams(query), [query]);
  const [filterParams, setFilterParams] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const key of ["active", "categoryId", "stationId"]) {
      const value = initialParams.get(key);
      if (value) initial[key] = value;
    }
    return initial;
  });

  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      setEditor(null);
      setNotice({ text: message, error: false });
      setMutationVersion((v) => v + 1);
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
    void run(
      () => (editor.item ? axios.put(`${target}/${editor.item.id}`, data) : axios.post(target, data)),
      `${itemLabel[0].toUpperCase()}${itemLabel.slice(1)} saved.`,
    );
  }

  const remove = useCallback((item: T) => {
    if (!window.confirm(`Delete ${item.name}?`)) return;
    void run(() => axios.delete(`/api/restaurant/${resource}/${item.id}`), `${item.name} was deleted.`);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resource]);

  const bulkRemove = useCallback((rows: T[], resetSelection: () => void) => {
    if (!rows.length) return;
    if (!window.confirm(`Delete ${rows.length} selected ${itemLabel}${rows.length === 1 ? "" : "s"}?`)) return;
    void run(
      async () => {
        await Promise.all(rows.map((row) => axios.delete(`/api/restaurant/${resource}/${row.id}`)));
        resetSelection();
      },
      `${rows.length} ${itemLabel}${rows.length === 1 ? "" : "s"} deleted.`,
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resource, itemLabel]);

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const nextFilters: Record<string, string> = {};
    for (const [key, value] of formData.entries()) {
      if (key === "search" || (scope && key === scope.key)) continue;
      if (typeof value === "string" && value.trim()) {
        nextFilters[key] = value.trim();
      }
    }
    setFilterParams(nextFilters);

    const nextUrl = new URL(window.location.href);
    for (const key of ["active", "categoryId", "stationId"]) {
      if (nextFilters[key]) nextUrl.searchParams.set(key, nextFilters[key]);
      else nextUrl.searchParams.delete(key);
    }
    nextUrl.searchParams.set("page", "1");
    window.history.replaceState(window.history.state, "", `${path}${nextUrl.search}`);
  };

  const resetAllFilters = () => {
    setFilterParams({});
    const nextUrl = new URL(window.location.href);
    for (const key of ["active", "categoryId", "stationId"]) {
      nextUrl.searchParams.delete(key);
    }
    nextUrl.searchParams.set("page", "1");
    window.history.replaceState(window.history.state, "", `${path}${nextUrl.search}`);
  };

  const initialData = useMemo(
    () => toDataFetchResult(result, result.pageSize || 25),
    [result],
  );

  const fetchDataFn = useCallback(
    (params: DataFetchParams) =>
      fetchPagedResource<T>(`/api/restaurant/${listResource ?? resource}`, params, {
        extraParams: filterParams,
        fallbackPageSize: result.pageSize || 25,
      }),
    [listResource, resource, filterParams, result.pageSize],
  );

  const canUpdate = can(session, `${permission}.update`);
  const canDelete = can(session, `${permission}.delete`);

  const getColumns = useCallback((): ColumnDef<T, unknown>[] => {
    const dataCols: ColumnDef<T, unknown>[] = customColumns
      ? customColumns
      : headers.map((header, index) => ({
          id: `col_${index}`,
          accessorFn: (row: T) => (index === 0 ? row.name : String(row.id)),
          header: ({ column }) => <DataTableColumnHeader column={column} title={header} />,
          cell: ({ row }) => cells(row.original)[index],
          size: index === 0 ? 240 : 140,
        }));

    return [
      createSelectionColumn<T>(),
      ...dataCols,
      {
        accessorKey: "isActive",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Availability" />,
        cell: ({ row }) => (
          <Badge variant={row.original.isActive ? "success" : "secondary"}>
            {row.original.isActive ? "Available" : "Unavailable"}
          </Badge>
        ),
        size: 130,
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {canUpdate && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    setNotice(null);
                    setEditor({ item });
                  }}
                >
                  Edit
                </Button>
              )}
              {extraActions?.(item)}
              {canDelete && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => remove(item)}
                >
                  Delete
                </Button>
              )}
            </div>
          );
        },
        enableSorting: false,
        enableHiding: false,
        size: 220,
      },
    ];
  }, [customColumns, headers, cells, canUpdate, canDelete, busy, extraActions, remove]);

  const exportConfig = useMemo(() => {
    if (customExportConfig) {
      return {
        ...customExportConfig,
        enableCsv: true,
        enableExcel: true,
      };
    }
    return {
      entityName: title.toLowerCase(),
      columnMapping: { name: "Name", isActive: "Availability" },
      columnWidths: [{ wch: 28 }, { wch: 16 }],
      headers: ["name", "isActive"],
      transformFunction: (row: T) => ({
        name: row.name,
        isActive: row.isActive ? "Available" : "Unavailable",
      }),
      enableCsv: true,
      enableExcel: true,
    };
  }, [customExportConfig, title]);

  const filterKey = useMemo(
    () => `${mutationVersion}:${JSON.stringify(filterParams)}`,
    [mutationVersion, filterParams],
  );

  return (
    <section className="max-w-7xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">{title}</h1>
        {can(session, `${permission}.create`) && (
          <Button disabled={busy} onClick={() => { setNotice(null); setEditor({}); }}>
            Add {itemLabel}
          </Button>
        )}
      </header>

      <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3" key={query}>
        <label className="grid gap-1 text-sm font-medium">
          Availability
          <select
            name="active"
            className={selectStyle}
            defaultValue={filterParams.active ?? ""}
          >
            <option value="">All</option>
            <option value="true">Available</option>
            <option value="false">Unavailable</option>
          </select>
        </label>
        {filters}
        <Button variant="outline" type="submit">Apply filters</Button>
        {Object.keys(filterParams).length > 0 && (
          <Button variant="ghost" type="button" onClick={resetAllFilters}>
            Clear filters
          </Button>
        )}
      </form>

      {editor && (
        <form
          onSubmit={save}
          className="rounded-lg border border-slate-200 bg-white p-5"
          key={editor.item?.id ?? "create"}
        >
          <h2 className="text-lg font-semibold">
            {editor.item ? `Edit ${editor.item.name}` : `Add ${itemLabel}`}
          </h2>
          <fieldset disabled={busy} className="mt-4 grid gap-4 sm:grid-cols-2">
            {renderFields(editor.item)}
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit">{busy ? "Saving…" : "Save"}</Button>
              <Button type="button" variant="outline" onClick={() => setEditor(null)}>
                Cancel
              </Button>
            </div>
          </fieldset>
        </form>
      )}

      {notice && (
        <Alert role={notice.error ? "alert" : "status"} variant={notice.error ? "destructive" : "success"}>
          {notice.text}
        </Alert>
      )}

      <DataTable<T, unknown>
        getColumns={getColumns}
        fetchDataFn={fetchDataFn}
        exportConfig={exportConfig}
        idField="id"
        initialData={initialData}
        initialPage={result.page}
        initialPageSize={result.pageSize || 25}
        initialSearch={initialParams.get("search") ?? ""}
        refreshKey={filterKey}
        pageSizeOptions={[10, 25, 50, 100]}
        renderToolbarContent={({ selectedRows, totalSelectedCount, resetSelection }) =>
          totalSelectedCount > 0 && canDelete ? (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={busy}
              onClick={() => bulkRemove(selectedRows, resetSelection)}
            >
              Delete ({totalSelectedCount})
            </Button>
          ) : null
        }
        config={{
          columnResizingTableId: `luypos-catalog-${resource}`,
          enableDateFilter: false,
          enableRowSelection: canDelete,
          enableKeyboardNavigation: true,
          manualSorting: false,
          defaultPageSize: result.pageSize || 25,
          searchPlaceholder: `Search ${title.toLowerCase()}...`,
        }}
      />
    </section>
  );
}
