"use client";

import { ChevronRight, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Sidebar, SidebarMenuButton } from "@/components/ui/sidebar";
import { useMessages } from "@/features/preferences/provider";
import { dashboardRoute, orderedWorkspaceGroups, type WorkspaceGroup, type WorkspaceLink } from "./access";
import { WorkspaceIcon, WorkspaceGroupIcon, MenuIcon } from "./workspace-icon";

type WorkspaceSidebarProps = {
  links: WorkspaceLink[];
  active?: string;
  openGroup: WorkspaceGroup | null;
  onOpenGroupChange: (group: WorkspaceGroup | null) => void;
};

function WorkspaceNav({ links, active, openGroup, onOpenGroupChange, collapsed, onNavigate, onExpandGroup }: WorkspaceSidebarProps & {
  collapsed?: boolean;
  onNavigate?: () => void;
  onExpandGroup?: (group: WorkspaceGroup) => void;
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
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4">
      <div className="space-y-1">
        {orderedWorkspaceGroups(links).map(group => {
          const pages = links.filter(link => (link.groupKey ?? link.group) === group);
          if (pages.length === 0) return null;
          if (!group) return <div key={dashboardRoute} className="mb-4 border-b border-brand-foreground/10 pb-3">
            {pages.map(page => <WorkspacePageLink key={page.href} page={page} active={active} onNavigate={onNavigate} icon collapsed={collapsed} />)}
          </div>;

          const open = openGroup === group;
          const groupLabel = pages[0].group ?? group;
          const containsCurrentPage = pages.some(page => page.href === active);
          if (collapsed) return <SidebarMenuButton key={group} isActive={containsCurrentPage} tooltip={t(groupLabel)} type="button"
            onClick={() => onExpandGroup?.(group)} aria-label={t(groupLabel)}
            className="min-h-11 text-brand-muted hover:bg-brand-foreground/10 hover:text-brand-foreground data-[active=true]:bg-brand-accent/15 data-[active=true]:text-brand-accent">
            <WorkspaceGroupIcon group={groupLabel} icon={pages[0].groupIcon} className="size-5 shrink-0" />
          </SidebarMenuButton>;

          const submenus = [...new Set(pages.map(page => page.submenuKey ?? page.submenu))];
          return <Collapsible key={group} open={open} onOpenChange={next => onOpenGroupChange(next ? group : null)}>
            <CollapsibleTrigger asChild>
              <button type="button" data-current={containsCurrentPage} className="group/menu flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-brand-muted outline-none transition-colors hover:bg-brand-foreground/8 hover:text-brand-foreground focus-visible:ring-2 focus-visible:ring-brand-accent data-[current=true]:text-brand-foreground data-[state=open]:bg-brand-foreground/6 data-[state=open]:text-brand-foreground">
                <WorkspaceGroupIcon group={groupLabel} icon={pages[0].groupIcon} className="size-[1.125rem] shrink-0 group-data-[current=true]/menu:text-brand-accent" />
                <span className="min-w-0 flex-1 leading-5">{t(groupLabel)}</span>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 opacity-70 transition-transform group-data-[state=open]/menu:rotate-90 motion-reduce:transition-none" />
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-1 ml-[1.3rem] space-y-1 border-l border-brand-foreground/12 pl-2 pb-2">
              {submenus.map(submenu => {
                const children = pages.filter(page => (page.submenuKey ?? page.submenu) === submenu);
                if (!submenu) return <div key="pages" className="space-y-0.5">{children.map(page => <WorkspacePageLink key={page.href} page={page} active={active} onNavigate={onNavigate} icon />)}</div>;
                const current = children.some(page => page.href === active);
                return <WorkspaceSubmenu key={submenu + (current ? active : "")} label={children[0].submenu ?? submenu} pages={children} active={active} onNavigate={onNavigate} />;
              })}
            </CollapsibleContent>
          </Collapsible>;
        })}
      </div>
    </nav>
  );
}

function WorkspacePageLink({ page, active, onNavigate, icon, collapsed }: {
  page: WorkspaceLink; active?: string; onNavigate?: () => void; icon?: boolean; collapsed?: boolean;
}) {
  const t = useMessages();
  return <SidebarMenuButton asChild isActive={page.href === active} tooltip={collapsed ? t(page.label) : undefined}
    className={icon ? "min-h-11 text-brand-muted hover:bg-brand-foreground/8 hover:text-brand-foreground focus-visible:ring-brand-accent data-[active=true]:bg-brand-accent/15 data-[active=true]:text-brand-accent" :
      "min-h-9 gap-2 px-3 py-2 text-[13px] font-normal text-brand-muted hover:bg-brand-foreground/8 hover:text-brand-foreground focus-visible:ring-brand-accent data-[active=true]:bg-brand-accent/15 data-[active=true]:text-brand-accent"}>
    <Link href={page.href} onNavigate={onNavigate} aria-current={page.href === active ? "page" : undefined}>
      <WorkspaceIcon href={page.href} icon={page.icon} className={icon ? "size-[1.125rem] shrink-0" : "size-3.5 shrink-0 opacity-85"} />
      <span className="min-w-0 leading-5 group-data-[state=collapsed]/sidebar:sr-only">{t(page.label)}</span>
    </Link>
  </SidebarMenuButton>;
}

function WorkspaceSubmenu({ label, pages, active, onNavigate }: {
  label: string; pages: WorkspaceLink[]; active?: string; onNavigate?: () => void;
}) {
  const t = useMessages();
  const current = pages.some(page => page.href === active);
  const [open, setOpen] = useState(current);
  return <Collapsible open={open} onOpenChange={setOpen}>
    <CollapsibleTrigger asChild>
      <button type="button" data-current={current} className="group/submenu flex min-h-9 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] font-medium text-brand-muted outline-none hover:bg-brand-foreground/8 hover:text-brand-foreground focus-visible:ring-2 focus-visible:ring-brand-accent data-[current=true]:text-brand-foreground">
        <MenuIcon icon={pages[0]?.submenuIcon} fallback="folder" className="size-3.5 shrink-0 opacity-85" />
        <span className="min-w-0 flex-1 leading-5">{t(label)}</span>
        <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 opacity-75 transition-transform group-data-[state=open]/submenu:rotate-90 group-data-[current=true]/submenu:text-brand-accent motion-reduce:transition-none" />
      </button>
    </CollapsibleTrigger>
    <CollapsibleContent className="ml-[0.9rem] space-y-0.5 border-l border-brand-foreground/12 pl-2 pt-0.5">
      {pages.map(page => <WorkspacePageLink key={page.href} page={page} active={active} onNavigate={onNavigate} />)}
    </CollapsibleContent>
  </Collapsible>;
}

function WorkspaceBrand({ onNavigate }: { onNavigate?: () => void }) {
  const t = useMessages();

  return (
    <Link href={dashboardRoute} onNavigate={onNavigate} aria-label={t("LuyPOS home")}
      className="flex h-[71px] min-w-0 items-center px-5 outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-inset group-data-[state=collapsed]/sidebar:justify-center group-data-[state=collapsed]/sidebar:px-0">
      <span className="group-data-[state=collapsed]/sidebar:hidden">
        <Image src="/brand/bilingual-reverse.svg" alt="" width={124} height={44} />
      </span>
      <Image src="/icon.svg" alt="" width={34} height={34}
        className="hidden rounded-lg group-data-[state=collapsed]/sidebar:block" />
    </Link>
  );
}

export function WorkspaceSidebar({ collapsed, onExpandGroup, ...nav }: WorkspaceSidebarProps & { collapsed: boolean; onExpandGroup: (group: WorkspaceGroup) => void }) {
  return (
    <Sidebar id="workspace-sidebar" collapsed={collapsed} className="w-[17rem] border-brand-foreground/10 bg-brand text-brand-foreground">
      <div className="shrink-0 border-b border-brand-foreground/10"><WorkspaceBrand /></div>
      <WorkspaceNav {...nav} collapsed={collapsed} onExpandGroup={onExpandGroup} />
    </Sidebar>
  );
}

export function WorkspaceSidebarDrawer({ onNavigate, ...nav }: WorkspaceSidebarProps & { onNavigate: () => void }) {
  const t = useMessages();

  return (
    <DialogContent
      aria-describedby={undefined}
      showCloseButton={false}
      className="top-0 bottom-0 left-0 flex h-dvh w-[min(19rem,90vw)] max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-y-0 border-l-0 border-brand-foreground/10 bg-brand p-0 text-brand-foreground sm:max-w-none"
    >
      <DialogTitle className="sr-only">{t("Workspace menu")}</DialogTitle>
      <div className="flex shrink-0 items-center justify-between border-b border-brand-foreground/10 pr-3">
        <WorkspaceBrand onNavigate={onNavigate} />
        <DialogClose asChild>
          <Button type="button" variant="ghost" size="icon" aria-label={t("Close navigation")}
            className="size-10 text-brand-muted hover:bg-brand-foreground/10 hover:text-brand-foreground focus-visible:ring-brand-accent focus-visible:ring-offset-0">
            <X aria-hidden="true" />
          </Button>
        </DialogClose>
      </div>
      <WorkspaceNav {...nav} onNavigate={onNavigate} />
    </DialogContent>
  );
}
