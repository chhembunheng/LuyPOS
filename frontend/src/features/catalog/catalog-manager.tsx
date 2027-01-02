"use client";

import { PageHeader } from "@/components/page-header";
import { toast } from "sonner";

import { Message, useMessages } from "@/features/preferences/provider";
import { FieldSelect, SelectOption } from "@/components/field-select";
import type { ColumnDef } from "@tanstack/react-table";
import axios from "axios";
import { Filter, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { ConfirmActionDialog, type ActionConfirmation } from "@/components/confirm-action-dialog";
import { RowActions } from "@/components/row-actions";
import { DataTable, type DataFetchParams } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { can, type EmployeeSession } from "@/features/identity/access";
import { getApiErrorMessage } from "@/lib/api-error";
import { createSelectionColumn, fetchPagedResource, toDataFetchResult } from "@/lib/data-table-adapter";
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
  renderFields, toPayload, extraActions, filters, scope, headerDescription, headerActions,
}: CatalogScreenData<T> & {
  title: string; itemLabel: string; path: string; resource: string; listResource?: string; permission: string;
  headers: string[]; cells: (row: T) => ReactNode[];
  columns?: ColumnDef<T, unknown>[];
  exportConfig?: CatalogExportConfig<T>;
  renderFields: (item?: T) => ReactNode; toPayload: (form: FormData) => object;
  extraActions?: (item: T) => ReactNode; filters?: (values: Record<string, string>) => ReactNode; scope?: { key: string; value: number };
  headerDescription?: ReactNode; headerActions?: ReactNode;
}) {
  const router = useRouter();
  const t = useMessages();
  const singular = t(itemLabel[0].toUpperCase() + itemLabel.slice(1));
  const [editor, setEditor] = useState<Editor<T> | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<ActionConfirmation | null>(null);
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

  const run = useCallback(async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      setEditor(null);
      setConfirmation(null);
      toast.success(message);
      setMutationVersion((v) => v + 1);
      router.refresh();
    } catch (error) {
      setNotice({ text: getApiErrorMessage(error, t("Unable to save {item}.", { item: singular })), error: true });
    } finally {
      setBusy(false);
    }
  }, [singular, router, t]);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    const data = toPayload(new FormData(event.currentTarget));
    const target = `/api/restaurant/${resource}`;
    void run(
      () => (editor.item ? axios.put(`${target}/${editor.item.id}`, data) : axios.post(target, data)),
      t("Saved {item}.", { item: singular }),
    );
  }

  const remove = useCallback((item: T) => {
    setNotice(null);
    setConfirmation({
      title: t("Delete {name}?", { name: item.name }),
      description: t("This removes the {item} from the catalog.", { item: singular }),
      label: "Delete",
      confirm: () => void run(() => axios.delete(`/api/restaurant/${resource}/${item.id}`), t("Deleted {name}.", { name: item.name })),
    });
  }, [singular, resource, run, t]);

  function bulkRemove(rows: T[], resetSelection: () => void) {
    if (!rows.length) return;
    setNotice(null);
    setConfirmation({
      title: t("Delete {count} selected {item}?", { count: rows.length, item: singular }),
      description: "Each selected record will be removed from the catalog.",
      label: t("Delete {count}", { count: rows.length }),
      confirm: async () => {
        setBusy(true);
        setNotice(null);
        try {
          const results = await Promise.allSettled(rows.map(row => axios.delete(`/api/restaurant/${resource}/${row.id}`)));
          const deleted = results.filter(result => result.status === "fulfilled").length;
          const failed = results.find(result => result.status === "rejected");
          if (deleted) {
            resetSelection();
            setConfirmation(null);
            setMutationVersion(version => version + 1);
            router.refresh();
          }
          if (failed) setNotice({
            text: `${t("{count} of {total} deleted.", { count: deleted, total: rows.length })} ${getApiErrorMessage(failed.reason, t("The remaining records could not be deleted."))}`,
            error: true,
          });
          else toast.success(t("Deleted {count} selected records.", { count: rows.length }));
        } finally {
          setBusy(false);
        }
      },
    });
  }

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
            <Message text={row.original.isActive ? "Available" : "Unavailable"} />
          </Badge>
        ),
        size: 130,
      },
      {
        id: "actions",
        header: () => <div className="text-right"><Message text="Actions" /></div>,
        cell: ({ row }) => {
          const item = row.original;
          const extra = extraActions?.(item);
          if (!canUpdate && !canDelete && !extra) return null;

          return (
            <div className="flex justify-end">
              <RowActions name={item.name} disabled={busy}>
                {canUpdate && (
                  <DropdownMenuItem onSelect={() => { setNotice(null); setEditor({ item }); }}>
                    <Pencil aria-hidden="true" /> <Message text="Edit" />
                  </DropdownMenuItem>
                )}
                {extra}
                {canDelete && <>
                  {(canUpdate || extra) && <DropdownMenuSeparator />}
                  <DropdownMenuItem variant="destructive" onSelect={() => remove(item)}>
                    <Trash2 aria-hidden="true" /> <Message text="Delete" />
                  </DropdownMenuItem>
                </>}
              </RowActions>
            </div>
          );
        },
        enableSorting: false,
        enableHiding: false,
        size: 84,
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
      <PageHeader title={t(title)} description={headerDescription}>
        {headerActions}
        {can(session, `${permission}.create`) && (
          <Button disabled={busy} onClick={() => { setNotice(null); setEditor({}); }}>
            <Plus aria-hidden="true" /> {t("Add {item}", { item: singular })}
          </Button>
        )}
      </PageHeader>

      <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-3" key={JSON.stringify(filterParams)}>
        <label className="grid gap-1 text-sm font-medium">
          <Message text="Availability" />
          <FieldSelect
            name="active"
            defaultValue={filterParams.active ?? ""}
          >
            <SelectOption value=""><Message text="All" /></SelectOption>
            <SelectOption value="true"><Message text="Available" /></SelectOption>
            <SelectOption value="false"><Message text="Unavailable" /></SelectOption>
          </FieldSelect>
        </label>
        {filters?.(filterParams)}
        <Button variant="outline" type="submit" className="h-10"><Filter aria-hidden="true" /> <Message text="Apply filters" /></Button>
        {Object.keys(filterParams).length > 0 && (
          <Button variant="ghost" type="button" onClick={resetAllFilters}>
            <Message text="Clear filters" />
          </Button>
        )}
      </form>

      <Dialog open={editor !== null} onOpenChange={open => { if (!open && !busy) setEditor(null); }}>
        {editor && (
          <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-3xl" aria-describedby={undefined}>
            <DialogHeader>
              <DialogTitle>{editor.item ? t("Edit {name}", { name: editor.item.name }) : t("Add {item}", { item: singular })}</DialogTitle>
            </DialogHeader>
            <form onSubmit={save} key={editor.item?.id ?? "create"}>
              {notice?.error && <Alert className="mb-3" role="alert" variant="destructive">{notice.text}</Alert>}
              <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
                {renderFields(editor.item)}
                <div className="flex justify-end gap-2 sm:col-span-2">
                  <Button type="button" variant="outline" onClick={() => setEditor(null)}><Message text="Cancel" /></Button>
                  <Button type="submit"><Message text={busy ? "Saving…" : "Save"} /></Button>
                </div>
              </fieldset>
            </form>
          </DialogContent>
        )}
      </Dialog>

      <ConfirmActionDialog confirmation={confirmation} busy={busy}
        error={notice?.error ? notice.text : undefined} onClose={() => setConfirmation(null)} />

      {notice && !editor && !confirmation && (
        <Alert role="alert" variant="destructive">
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
              <Trash2 aria-hidden="true" /> {t("Delete ({count})", { count: totalSelectedCount })}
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
          searchPlaceholder: t("Search {name}…", { name: t(title) }),
        }}
      />
    </section>
  );
}
