"use client";

import { EllipsisVertical } from "lucide-react";
import { Children, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/features/preferences/provider";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export function RowActions({ name, disabled, children }: { name: string; disabled?: boolean; children: ReactNode }) {
  const t = useMessages();
  const items = Children.toArray(children);
  if (!items.length) return null;

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" aria-label={t("Actions for {name}", { name })} disabled={disabled}
          className="data-[state=open]:bg-accent data-[state=open]:text-accent-foreground">
          <EllipsisVertical aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        {items}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
