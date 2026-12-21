import type { Column } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown, EyeOff } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface DataTableColumnHeaderProps<TData, TValue>
  extends React.HTMLAttributes<HTMLDivElement> {
  column: Column<TData, TValue>;
  title: string;
}

export function DataTableColumnHeader<TData, TValue>({
  column,
  title,
  className,
}: DataTableColumnHeaderProps<TData, TValue>) {
  if (!column.getCanSort()) {
    return <div className={cn("text-xs font-medium text-[#647084]", className)}>{title}</div>;
  }

  const currentDirection = column.getIsSorted();

  const setSorting = (direction: "asc" | "desc" | false) => {
    if (direction === false) {
      column.toggleSorting(undefined, false);
      return;
    }
    column.toggleSorting(direction === "desc", false);
  };

  return (
    <div className={cn("flex items-center", className)}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2.5 h-8 px-2.5 text-xs font-medium text-[#647084] hover:bg-[#efede7] hover:text-[#182748] data-[state=open]:bg-[#efede7] data-[state=open]:text-[#182748] focus-visible:ring-0"
          >
            <span>{title}</span>
            {currentDirection === "desc" ? (
              <ArrowDown className="ml-1.5 size-3.5 text-[#182748]" />
            ) : currentDirection === "asc" ? (
              <ArrowUp className="ml-1.5 size-3.5 text-[#182748]" />
            ) : (
              <ChevronsUpDown className="ml-1.5 size-3.5 opacity-60" />
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onClick={() => setSorting("asc")}>
            <ArrowUp className="mr-2 size-3.5 text-[#647084]" />
            Asc
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setSorting("desc")}>
            <ArrowDown className="mr-2 size-3.5 text-[#647084]" />
            Desc
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => column.toggleVisibility(false)}>
            <EyeOff className="mr-2 size-3.5 text-[#647084]" />
            Hide
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
