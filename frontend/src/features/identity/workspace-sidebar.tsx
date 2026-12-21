"use client";

import { ChevronRight, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Sidebar, SidebarMenuButton } from "@/components/ui/sidebar";
import { useMessages } from "@/features/preferences/provider";
import { dashboardRoute, workspaceGroups, type WorkspaceGroup, type WorkspaceLink } from "./access";
import { WorkspaceIcon } from "./workspace-icon";

type WorkspaceSidebarProps = {
  links: WorkspaceLink[];
  active?: string;
  openGroup: WorkspaceGroup | null;
  onOpenGroupChange: (group: WorkspaceGroup | null) => void;
};

function WorkspaceNav({ links, active, openGroup, onOpenGroupChange, collapsed, onNavigate }: WorkspaceSidebarProps & {
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const t = useMessages();
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav || !active) return;

    const frame = requestAnimationFrame(() => {
      const link = nav.querySelector('a[aria-current="page"]');
      if (!link?.getClientRects().length || nav.clientHeight === 0) return;

      const visibleTop = nav.getBoundingClientRect().top + nav.clientTop;
      const visibleBottom = visibleTop + nav.clientHeight;
      const { top, bottom } = link.getBoundingClientRect();

      // Scroll just the menu so revealing a link never moves the page.
      if (top < visibleTop) {
        nav.scrollTop += Math.floor(top - visibleTop);
      } else if (bottom > visibleBottom) {
        nav.scrollTop += Math.ceil(bottom - visibleBottom);
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [active, collapsed, openGroup, pathname]);

  return (
    <nav ref={navRef} aria-label={t("Workspace")}
      className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-3 py-3.5 group-data-[state=collapsed]/sidebar:space-y-4">
      {[undefined, ...workspaceGroups].map(group => {
        const pages = links.filter(link => link.group === group);
        if (pages.length === 0) return null;

        const menu = (
          <ul key={group ?? dashboardRoute} className="space-y-0.5">
            {pages.map(({ href, label }) => (
              <li key={href}>
                <SidebarMenuButton asChild isActive={href === active} tooltip={collapsed ? t(label) : undefined}>
                  <Link href={href} onNavigate={onNavigate} aria-current={href === active ? "page" : undefined}>
                    <WorkspaceIcon href={href} className="size-[1.125rem] shrink-0" />
                    <span className="leading-5 group-data-[state=collapsed]/sidebar:sr-only">{t(label)}</span>
                  </Link>
                </SidebarMenuButton>
              </li>
            ))}
          </ul>
        );
        if (!group) return menu;

        if (collapsed) {
          return <div key={group}>
            <h2 className="sr-only">{t(group)}</h2>
            <div aria-hidden="true" className="mx-auto my-2 w-5 border-t" />
            {menu}
          </div>;
        }

        const open = openGroup === group;
        const containsCurrentPage = pages.some(({ href }) => href === active);

        return (
          <Collapsible key={group} open={open} onOpenChange={next => onOpenGroupChange(next ? group : null)}>
            <h2>
              <CollapsibleTrigger asChild>
                <Button type="button" variant="ghost" size="sm" data-current={!open && containsCurrentPage}
                  className="group/section h-auto min-h-9 w-full justify-between rounded-lg px-3 py-2 text-left font-semibold text-muted-foreground hover:bg-muted hover:text-foreground data-[current=true]:bg-accent data-[current=true]:text-accent-foreground">
                  {t(group)}
                  <ChevronRight aria-hidden="true" className="transition-transform group-data-[state=open]/section:rotate-90 motion-reduce:transition-none" />
                </Button>
              </CollapsibleTrigger>
            </h2>
            <CollapsibleContent className="pt-0.5">{menu}</CollapsibleContent>
          </Collapsible>
        );
      })}
    </nav>
  );
}

function WorkspaceBrand({ onNavigate }: { onNavigate?: () => void }) {
  const t = useMessages();

  return (
    <Link href={dashboardRoute} onNavigate={onNavigate} aria-label={t("LuyPOS home")}
      className="flex h-[71px] min-w-0 items-center px-5 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset group-data-[state=collapsed]/sidebar:justify-center group-data-[state=collapsed]/sidebar:px-0">
      <span className="group-data-[state=collapsed]/sidebar:hidden">
        <Image src="/brand/bilingual.svg" alt="" width={124} height={44} className="brand-logo-light" />
        <Image src="/brand/bilingual-reverse.svg" alt="" width={124} height={44} className="brand-logo-dark" />
      </span>
      <Image src="/icon.svg" alt="" width={34} height={34}
        className="hidden rounded-lg group-data-[state=collapsed]/sidebar:block" />
    </Link>
  );
}

export function WorkspaceSidebar({ collapsed, ...nav }: WorkspaceSidebarProps & { collapsed: boolean }) {
  return (
    <Sidebar id="workspace-sidebar" collapsed={collapsed}>
      <div className="shrink-0 border-b"><WorkspaceBrand /></div>
      <WorkspaceNav {...nav} collapsed={collapsed} />
    </Sidebar>
  );
}

export function WorkspaceSidebarDrawer({ onNavigate, ...nav }: WorkspaceSidebarProps & { onNavigate: () => void }) {
  const t = useMessages();

  return (
    <DialogContent
      aria-describedby={undefined}
      showCloseButton={false}
      className="top-0 bottom-0 left-0 flex h-dvh w-[min(19rem,90vw)] max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-y-0 border-l-0 p-0 text-card-foreground sm:max-w-none"
    >
      <DialogTitle className="sr-only">{t("Workspace menu")}</DialogTitle>
      <div className="flex shrink-0 items-center justify-between border-b pr-3">
        <WorkspaceBrand onNavigate={onNavigate} />
        <DialogClose asChild>
          <Button type="button" variant="ghost" size="icon" className="size-10" aria-label={t("Close navigation")}>
            <X aria-hidden="true" />
          </Button>
        </DialogClose>
      </div>
      <WorkspaceNav {...nav} onNavigate={onNavigate} />
    </DialogContent>
  );
}
