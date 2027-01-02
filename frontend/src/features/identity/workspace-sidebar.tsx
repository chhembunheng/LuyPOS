"use client";

import { ChevronRight, Star, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Sidebar, SidebarMenuButton } from "@/components/ui/sidebar";
import { useMessages } from "@/features/preferences/provider";
import { dashboardRoute, orderedWorkspaceGroups, type WorkspaceGroup, type WorkspaceLink } from "./access";
import { WorkspaceIcon, WorkspaceGroupIcon } from "./workspace-icon";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { sidebarFavorites } from "./sidebar-menu";

type WorkspaceSidebarProps = {
  links: WorkspaceLink[];
  active?: string;
  openGroup: WorkspaceGroup | null;
  onOpenGroupChange: (group: WorkspaceGroup | null) => void;
  favorites: string[];
  onToggleFavorite: (href: string) => void;
  badges: Record<string, number>;
};

function WorkspaceNav({ links, active, openGroup, onOpenGroupChange, collapsed, onNavigate, favorites, onToggleFavorite, badges }: WorkspaceSidebarProps & {
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const t = useMessages();
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  const renderPage = (page: WorkspaceLink, shortcut = false) => <WorkspacePageLink key={page.href} page={page} active={active} onNavigate={onNavigate} icon collapsed={collapsed} pinned={favorites.includes(page.href)} onToggleFavorite={onToggleFavorite} count={badges[page.href]} shortcut={shortcut} />;
  const pinned = sidebarFavorites(links, favorites);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav || !active) return;

    const frame = requestAnimationFrame(() => {
      const link = nav.querySelector('a[aria-current="page"]:not([data-favorite])') ?? nav.querySelector('a[aria-current="page"]');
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
        {links.filter(page => !page.group).map(page => renderPage(page))}
        {pinned.length > 0 && <div className="my-3 space-y-1 border-y border-brand-foreground/10 py-3">
          {!collapsed && <p className="px-3 pb-1 text-xs font-medium text-brand-muted">{t("Favorites")}</p>}
          {pinned.map(page => renderPage(page, true))}
        </div>}
        {orderedWorkspaceGroups(links).map(group => {
          const pages = links.filter(link => (link.groupKey ?? link.group) === group);
          if (pages.length === 0) return null;
          if (!group) return null;
          if (pages.length === 1 && pages[0].label === pages[0].group) return renderPage({ ...pages[0], icon: pages[0].icon ?? pages[0].groupIcon });

          const open = openGroup === group;
          const groupLabel = pages[0].group ?? group;
          const containsCurrentPage = pages.some(page => page.href === active);
          const count = pages.reduce((sum, page) => sum + (badges[page.href] ?? 0), 0);
          if (collapsed) return <DropdownMenu key={group}><DropdownMenuTrigger asChild><SidebarMenuButton isActive={containsCurrentPage} type="button"
            title={t(groupLabel)} aria-label={t(groupLabel)}
            className="min-h-11 text-brand-muted hover:bg-brand-foreground/10 hover:text-brand-foreground data-[active=true]:bg-brand-accent/15 data-[active=true]:text-brand-accent">
            <WorkspaceGroupIcon group={groupLabel} icon={pages[0].groupIcon} className="size-5 shrink-0" />
            <MenuCount count={count} collapsed />
          </SidebarMenuButton></DropdownMenuTrigger><DropdownMenuContent side="right" align="start" className="min-w-48">
            {pages.map(page => <DropdownMenuItem key={page.href} asChild><Link href={page.href} aria-current={page.href === active ? "page" : undefined} className="aria-[current=page]:bg-accent">
              <WorkspaceIcon href={page.href} icon={page.icon} className="size-4" /><span className="flex-1">{t(page.label)}</span><MenuCount count={badges[page.href]} />
            </Link></DropdownMenuItem>)}
          </DropdownMenuContent></DropdownMenu>;

          return <Collapsible key={group} open={open} onOpenChange={next => onOpenGroupChange(next ? group : null)}>
            <CollapsibleTrigger asChild>
              <button type="button" data-current={containsCurrentPage} className="group/menu flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-brand-muted outline-none transition-colors hover:bg-brand-foreground/8 hover:text-brand-foreground focus-visible:ring-2 focus-visible:ring-brand-accent data-[current=true]:text-brand-foreground data-[state=open]:bg-brand-foreground/6 data-[state=open]:text-brand-foreground">
                <WorkspaceGroupIcon group={groupLabel} icon={pages[0].groupIcon} className="size-[1.125rem] shrink-0 group-data-[current=true]/menu:text-brand-accent" />
                <span className="min-w-0 flex-1 leading-5">{t(groupLabel)}</span>
                {!open && <MenuCount count={count} />}
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 opacity-70 transition-transform group-data-[state=open]/menu:rotate-90 motion-reduce:transition-none" />
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-1 ml-[1.3rem] space-y-1 border-l border-brand-foreground/12 pl-2 pb-2">
              {pages.map(page => renderPage(page))}
            </CollapsibleContent>
          </Collapsible>;
        })}
      </div>
    </nav>
  );
}

function MenuCount({ count = 0, collapsed }: { count?: number; collapsed?: boolean }) {
  if (count <= 0) return null;
  return <span className={`shrink-0 rounded-full bg-brand-accent px-1.5 py-0.5 text-[10px] font-semibold text-brand ${collapsed ? "absolute -top-1 -right-1" : ""}`}>{count > 99 ? "99+" : count}</span>;
}

function WorkspacePageLink({ page, active, onNavigate, icon, collapsed, pinned, onToggleFavorite, count, shortcut }: {
  page: WorkspaceLink; active?: string; onNavigate?: () => void; icon?: boolean; collapsed?: boolean; pinned: boolean; onToggleFavorite: (href: string) => void; count?: number; shortcut: boolean;
}) {
  const t = useMessages();
  const pinLabel = t(pinned ? "Unpin page" : "Pin page");
  return <div className="group/page flex min-w-0 items-center gap-0.5"><SidebarMenuButton asChild isActive={page.href === active} tooltip={collapsed ? t(page.label) : undefined}
    className={icon ? "min-h-11 text-brand-muted hover:bg-brand-foreground/8 hover:text-brand-foreground focus-visible:ring-brand-accent data-[active=true]:bg-brand-accent/15 data-[active=true]:text-brand-accent" :
      "min-h-9 gap-2 px-3 py-2 text-[13px] font-normal text-brand-muted hover:bg-brand-foreground/8 hover:text-brand-foreground focus-visible:ring-brand-accent data-[active=true]:bg-brand-accent/15 data-[active=true]:text-brand-accent"}>
    <Link href={page.href} onNavigate={onNavigate} aria-current={page.href === active ? "page" : undefined} data-favorite={shortcut || undefined} className="min-w-0 flex-1">
      <WorkspaceIcon href={page.href} icon={page.icon} className={icon ? "size-[1.125rem] shrink-0" : "size-3.5 shrink-0 opacity-85"} />
      <span className="min-w-0 flex-1 leading-5 group-data-[state=collapsed]/sidebar:sr-only">{t(page.label)}</span>
      <MenuCount count={count} collapsed={collapsed} />
    </Link>
  </SidebarMenuButton>{!collapsed && page.href !== dashboardRoute && <button type="button" title={pinLabel} aria-label={`${pinLabel}: ${t(page.label)}`} aria-pressed={pinned} onClick={() => onToggleFavorite(page.href)} className={`shrink-0 rounded-md p-1.5 hover:bg-brand-foreground/10 focus-visible:ring-2 focus-visible:ring-brand-accent ${pinned ? "text-brand-accent" : "text-brand-muted opacity-70 lg:opacity-0 lg:group-hover/page:opacity-100 focus-visible:opacity-100"}`}><Star className={`size-3.5 ${pinned ? "fill-current" : ""}`} aria-hidden="true" /></button>}</div>;
}


function WorkspaceBrand({ onNavigate }: { onNavigate?: () => void }) {
  const t = useMessages();

  return (
    <Link href={dashboardRoute} onNavigate={onNavigate} aria-label={t("LuyPOS home")}
      className="flex h-[63px] min-w-0 items-center px-5 outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-inset group-data-[state=collapsed]/sidebar:justify-center group-data-[state=collapsed]/sidebar:px-0">
      <span className="group-data-[state=collapsed]/sidebar:hidden">
        <Image src="/brand/bilingual-reverse.svg" alt="" width={124} height={44} />
      </span>
      <Image src="/icon.svg" alt="" width={34} height={34}
        className="hidden rounded-lg group-data-[state=collapsed]/sidebar:block" />
    </Link>
  );
}

export function WorkspaceSidebar({ collapsed, ...nav }: WorkspaceSidebarProps & { collapsed: boolean }) {
  return (
    <Sidebar id="workspace-sidebar" collapsed={collapsed} className="w-[17rem] border-brand-foreground/10 bg-brand text-brand-foreground">
      <div className="shrink-0 border-b border-brand-foreground/10"><WorkspaceBrand /></div>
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
