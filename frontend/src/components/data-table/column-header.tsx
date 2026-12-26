import { Message } from "@/features/preferences/provider";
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
    return <div className={cn("text-xs font-medium text-muted-foreground", className)}><Message text={title} /></div>;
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
            className="-ml-2.5 h-8 px-2.5 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground data-[state=open]:bg-secondary data-[state=open]:text-foreground focus-visible:ring-0"
          >
            <span><Message text={title} /></span>
            {currentDirection === "desc" ? (
              <ArrowDown className="ml-1.5 size-3.5 text-foreground" />
            ) : currentDirection === "asc" ? (
              <ArrowUp className="ml-1.5 size-3.5 text-foreground" />
            ) : (
              <ChevronsUpDown className="ml-1.5 size-3.5 opacity-60" />
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onClick={() => setSorting("asc")}>
            <ArrowUp className="mr-2 size-3.5 text-muted-foreground" />
            <Message text="Asc" />
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setSorting("desc")}>
            <ArrowDown className="mr-2 size-3.5 text-muted-foreground" />
            <Message text="Desc" />
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => column.toggleVisibility(false)}>
            <EyeOff className="mr-2 size-3.5 text-muted-foreground" />
            <Message text="Hide" />
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
