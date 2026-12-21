"use client";

import { Message, useMessages } from "@/features/preferences/provider";
import type { Table } from "@tanstack/react-table";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const getButtonSizeClass = (size: "sm" | "default" | "lg") => {
  switch (size) {
    case "sm":
      return "h-8 w-8 p-0";
    case "lg":
      return "h-9 w-9 p-0";
    default:
      return "h-8 w-8 p-0";
  }
};

interface DataTablePaginationProps<TData> {
  table: Table<TData>;
  totalItems?: number;
  totalSelectedItems?: number;
  enableRowSelection?: boolean;
  pageSizeOptions?: number[];
  size?: "sm" | "default" | "lg";
}

export function DataTablePagination<TData>({
  table,
  totalItems = 0,
  totalSelectedItems = 0,
  enableRowSelection = true,
  pageSizeOptions = [10, 20, 30, 40, 50],
  size = "default",
}: DataTablePaginationProps<TData>) {
  const t = useMessages();
  const { pageIndex, pageSize } = table.getState().pagination;
  const pageCount = table.getPageCount() || 1;
  const startItem = totalItems === 0 ? 0 : pageIndex * pageSize + 1;
  const endItem = Math.min(totalItems, (pageIndex + 1) * pageSize);

  return (
    <div className="flex w-full flex-col items-center justify-between gap-3 px-1 py-1 sm:flex-row sm:gap-6">
      <div className="flex-1 text-xs text-muted-foreground">
        {enableRowSelection
          ? t("{selected} of {total} row(s) selected.", { selected: totalSelectedItems, total: totalItems })
          : totalItems === 0
            ? t("No records")
            : t("Showing {start}–{end} of {total}", { start: startItem, end: endItem, total: totalItems })}
      </div>
      <div className="flex flex-wrap items-center gap-4 sm:gap-6">
        <div className="flex items-center gap-2">
          <p className="whitespace-nowrap text-xs font-medium text-secondary-foreground">
            <Message text="Rows per page" />
          </p>
          <Select
            value={`${pageSize}`}
            onValueChange={(value) => {
              const numericValue = parseInt(value, 10);
              if (Number.isNaN(numericValue) || numericValue <= 0) return;

              try {
                const url = new URL(window.location.href);
                url.searchParams.set("pageSize", value);
                url.searchParams.set("page", "1");
                window.history.replaceState({}, "", url.toString());

                table.setPagination({
                  pageIndex: 0,
                  pageSize: numericValue,
                });
              } catch (error) {
                console.error("Error updating pagination:", error);
              }
            }}
          >
            <SelectTrigger className="h-8 w-[70px] cursor-pointer text-xs" size="sm" aria-label={t("Rows per page")}>
              <SelectValue placeholder={pageSize} />
            </SelectTrigger>
            <SelectContent side="top" className="cursor-pointer">
              {pageSizeOptions.map((option) => (
                <SelectItem key={option} value={`${option}`} className="cursor-pointer text-xs">
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center justify-center text-xs font-medium text-secondary-foreground">
          {t("Page {page} of {total}", { page: pageIndex + 1, total: pageCount })}
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            aria-label={t("Go to first page")}
            variant="outline"
            className={`${getButtonSizeClass(size)} hidden lg:flex`}
            onClick={() => table.setPagination({ pageIndex: 0, pageSize })}
            disabled={!table.getCanPreviousPage()}
          >
            <ChevronsLeft className="size-4" aria-hidden="true" />
          </Button>
          <Button
            aria-label={t("Go to previous page")}
            variant="outline"
            className={getButtonSizeClass(size)}
            onClick={() => table.setPagination({ pageIndex: pageIndex - 1, pageSize })}
            disabled={!table.getCanPreviousPage()}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </Button>
          <Button
            aria-label={t("Go to next page")}
            variant="outline"
            className={getButtonSizeClass(size)}
            onClick={() => table.setPagination({ pageIndex: pageIndex + 1, pageSize })}
            disabled={!table.getCanNextPage()}
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
          <Button
            aria-label={t("Go to last page")}
            variant="outline"
            className={`${getButtonSizeClass(size)} hidden lg:flex`}
            onClick={() => table.setPagination({ pageIndex: pageCount - 1, pageSize })}
            disabled={!table.getCanNextPage()}
          >
            <ChevronsRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}
