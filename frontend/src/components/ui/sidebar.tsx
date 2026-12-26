"use client";

import { Slot } from "@radix-ui/react-slot";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./tooltip";

export function Sidebar({ className, collapsed, children, ...props }: ComponentProps<"aside"> & { collapsed: boolean }) {
  return (
    <aside
      data-slot="sidebar"
      data-state={collapsed ? "collapsed" : "expanded"}
      className={cn(
        "group/sidebar sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r bg-card text-card-foreground transition-[width] duration-200 motion-reduce:transition-none data-[state=collapsed]:w-[4.5rem] lg:flex",
        className,
      )}
      {...props}
    >
      <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
    </aside>
  );
}

export function SidebarMenuButton({ asChild, className, isActive, tooltip, ...props }: ComponentProps<"button"> & {
  asChild?: boolean;
  isActive?: boolean;
  tooltip?: string;
}) {
  const Component = asChild ? Slot : "button";
  const button = (
    <Component
      data-slot="sidebar-menu-button"
      data-active={isActive || undefined}
      className={cn(
        "relative flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-secondary-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        "group-data-[state=collapsed]/sidebar:justify-center group-data-[state=collapsed]/sidebar:px-0",
        "data-[active=true]:bg-accent data-[active=true]:font-semibold data-[active=true]:text-accent-foreground data-[active=true]:before:absolute data-[active=true]:before:inset-y-2.5 data-[active=true]:before:left-0 data-[active=true]:before:w-0.5 data-[active=true]:before:rounded-full data-[active=true]:before:bg-current",
        className,
      )}
      {...props}
    />
  );

  return tooltip ? (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent side="right">{tooltip}</TooltipContent>
    </Tooltip>
  ) : button;
}
