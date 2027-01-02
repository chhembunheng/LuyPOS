"use client";

import { createContext, useContext, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type PageHeaderProps = {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  className?: string;
};

export const WorkspacePageTitleContext = createContext<string | undefined>(undefined);

export function PageHeader({ title: fallbackTitle, description, children, className }: PageHeaderProps) {
  const title = useContext(WorkspacePageTitleContext) ?? fallbackTitle;
  return (
    <header data-slot="page-header" className={cn("flex min-h-12 w-full shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-border pb-4", className)}>
      <div className="min-w-0 flex-[1_1_12rem]">
        <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        {description && <div className="mt-1 text-sm leading-5 text-muted-foreground">{description}</div>}
      </div>
      {children && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 empty:hidden sm:justify-end">{children}</div>}
    </header>
  );
}
