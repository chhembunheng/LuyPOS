"use client";

import type { ColumnDef } from "@tanstack/react-table";
import axios from "axios";
import type { DataFetchParams, DataFetchResult } from "@/components/data-table/data-table";
import { Checkbox } from "@/components/ui/checkbox";

export type PagedApiResponse<T> = {
  items: T[];
  page: number;
  pageSize?: number;
  total: number;
};

export function toDataFetchResult<T>(
  pageData: PagedApiResponse<T>,
  fallbackPageSize = 25,
): DataFetchResult<T> {
  const limit = pageData.pageSize && pageData.pageSize > 0 ? pageData.pageSize : fallbackPageSize;
  const totalPages = Math.max(1, Math.ceil(pageData.total / limit));
  return {
    success: true,
    data: pageData.items,
    pagination: {
      page: pageData.page,
      limit,
      total_pages: totalPages,
      total_items: pageData.total,
    },
  };
}

export async function fetchPagedResource<T>(
  endpoint: string,
  params: DataFetchParams,
  options?: {
    extraParams?: Record<string, string | number | boolean | null | undefined>;
    includePageSize?: boolean;
    fallbackPageSize?: number;
    dateField?: (item: T) => string | null | undefined;
  },
): Promise<DataFetchResult<T>> {
  const query = new URLSearchParams();
  query.set("page", String(params.page));
  if (options?.includePageSize !== false && params.limit > 0) {
    query.set("pageSize", String(params.limit));
  }
  if (params.search) {
    query.set("search", params.search);
  }
  if (options?.extraParams) {
    for (const [key, value] of Object.entries(options.extraParams)) {
      if (value !== undefined && value !== null && value !== "") {
        query.set(key, String(value));
      }
    }
  }

  const response = await axios.get<PagedApiResponse<T>>(`${endpoint}?${query.toString()}`);
  let items = response.data.items;
  let total = response.data.total;

  if (options?.dateField && (params.from_date || params.to_date)) {
    const fromTime = params.from_date ? new Date(`${params.from_date}T00:00:00`).getTime() : null;
    const toTime = params.to_date ? new Date(`${params.to_date}T23:59:59.999`).getTime() : null;
    items = items.filter((item) => {
      const raw = options.dateField!(item);
      if (!raw) return false;
      const ms = new Date(raw).getTime();
      if (Number.isNaN(ms)) return false;
      if (fromTime !== null && ms < fromTime) return false;
      if (toTime !== null && ms > toTime) return false;
      return true;
    });
    total = items.length;
  }

  return toDataFetchResult(
    {
      ...response.data,
      items,
      total,
    },
    options?.fallbackPageSize ?? params.limit,
  );
}

export function createSelectionColumn<TData>(): ColumnDef<TData> {
  return {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        checked={
          table.getIsAllPageRowsSelected() ||
          (table.getIsSomePageRowsSelected() && "indeterminate")
        }
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        aria-label="Select all"
        className="translate-y-[2px]"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label="Select row"
        className="translate-y-[2px]"
      />
    ),
    enableSorting: false,
    enableHiding: false,
    size: 40,
  };
}
