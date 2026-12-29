"use client";

import { ChevronRight, Menu, PanelLeftClose, PanelLeftOpen, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { sidebarCookie, sidebarGroupsCookie } from "@/features/preferences/locale";
import { PreferencesMenu } from "@/features/preferences/preferences-menu";
import { savePreference, useMessages } from "@/features/preferences/provider";
import { activeWorkspace, dashboardRoute, orderedWorkspaceGroups, type WorkspaceGroup, type WorkspaceLink } from "./access";
import { menuManagementRoute } from "./role-routes";
import { cn } from "@/lib/utils";
import { WorkspaceAccount } from "./workspace-account";
import { accountRoute } from "./account-routes";
import { WorkspaceIcon } from "./workspace-icon";
import { WorkspaceSidebar, WorkspaceSidebarDrawer } from "./workspace-sidebar";
import { BranchSelector, type BranchOption } from "./branch-selector";

export function WorkspaceShell({ links, username, avatar, initialSidebarCollapsed, initialOpenGroup, children, branches = [], branchId = 1 }: {
  links: WorkspaceLink[];
  username: string;
  avatar?: string | null;
  initialSidebarCollapsed: boolean;
  initialOpenGroup?: WorkspaceGroup | null;
  children: ReactNode;
  branches?: BranchOption[];
  branchId?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const t = useMessages();
  const active = activeWorkspace(links, pathname);
  const atDashboard = pathname === dashboardRoute;
  const fullWidth = pathname === menuManagementRoute;
  const dashboardLabel = links.find(link => link.href === dashboardRoute)?.label ?? "Your workspace";
  const [collapsed, setCollapsed] = useState(initialSidebarCollapsed);
  const activeGroup = active?.groupKey ?? active?.group;
  const [sidebarSelection, setSidebarSelection] = useState(() => {
    const fallback = initialOpenGroup === undefined
      ? orderedWorkspaceGroups(links).find(group => group !== undefined) ?? null
      : initialOpenGroup;
    return { pathname, activeGroup, group: activeGroup ?? fallback };
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchOpener = useRef<HTMLButtonElement>(null);
  const searchTerm = query.trim().toLowerCase();
  const matching = links.filter(({ label }) => [label, t(label)].some(name => name.toLowerCase().includes(searchTerm)));

  // Reselect on navigation so manual toggles still work while staying on a page.
  if (sidebarSelection.pathname !== pathname || sidebarSelection.activeGroup !== activeGroup) {
    setSidebarSelection({ pathname, activeGroup, group: activeGroup ?? sidebarSelection.group });
  }

  useEffect(() => {
    function onShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "j" && searchOpener.current && !mobileOpen) {
        event.preventDefault();
        if (!searchOpen) searchOpener.current.click();
      }
    }
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, [mobileOpen, searchOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const desktop = window.matchMedia("(min-width: 64rem)");
    function closeOnDesktop() {
      if (desktop.matches) setMobileOpen(false);
    }
    closeOnDesktop();
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [mobileOpen]);

  function toggleSidebar() {
    const next = !collapsed;
    setCollapsed(next);
    savePreference(sidebarCookie, next ? "collapsed" : "expanded");
  }

  function changeOpenGroup(group: WorkspaceGroup | null) {
    setSidebarSelection({ pathname, activeGroup, group });
    savePreference(sidebarGroupsCookie, group ?? "");
  }

  const toggleLabel = t(collapsed ? "Expand sidebar" : "Collapse sidebar");
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const sidebar = { links, active: active?.href, openGroup: sidebarSelection.group, onOpenGroupChange: changeOpenGroup };

  return <div className="flex min-h-dvh bg-background text-foreground">
    <WorkspaceSidebar {...sidebar} collapsed={collapsed} onExpandGroup={group => {
      setCollapsed(false);
      savePreference(sidebarCookie, "expanded");
      changeOpenGroup(group);
    }} />
    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className={cn("mx-auto flex min-h-[72px] w-full items-center justify-between gap-3 px-4 sm:px-7 lg:px-8", !fullWidth && "max-w-[96rem]")}>
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <Button type="button" variant="outline" size="icon"
              aria-label={toggleLabel} title={toggleLabel} aria-expanded={!collapsed}
              aria-controls="workspace-sidebar" onClick={toggleSidebar}
              className="hidden size-10 shrink-0 shadow-none lg:inline-flex">
              <ToggleIcon aria-hidden="true" />
            </Button>
            <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
              <DialogTrigger asChild>
                <Button type="button" variant="outline" size="icon" aria-label={t("Open navigation")}
                  className="size-10 shrink-0 shadow-none lg:hidden">
                  <Menu aria-hidden="true" />
                </Button>
              </DialogTrigger>
              <WorkspaceSidebarDrawer {...sidebar} onNavigate={() => setMobileOpen(false)} />
            </Dialog>
            <nav aria-label={t("Page navigation")} className="min-w-0 text-sm">
              <ol className="flex min-w-0 items-center gap-2">
                {!atDashboard && (
                  <>
                    <li className="hidden shrink-0 text-muted-foreground sm:list-item">
                      <Link href={dashboardRoute} className="rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
                        {t(dashboardLabel)}
                      </Link>
                    </li>
                    <li aria-hidden="true" className="hidden shrink-0 text-muted-foreground sm:list-item">
                      <ChevronRight className="size-3.5" />
                    </li>
                  </>
                )}
                <li className="truncate font-semibold" aria-current="page">{t(pathname === accountRoute ? "My account" : atDashboard ? dashboardLabel : active?.label ?? "Workspace")}</li>
              </ol>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <BranchSelector branches={branches} active={branchId} />
            {links.length > 0 && (
              <Dialog open={searchOpen} onOpenChange={open => { if (open) setQuery(""); setSearchOpen(open); }}>
                <DialogTrigger asChild>
                  <Button ref={searchOpener} type="button" variant="outline" aria-label={t("Find a page")}
                    className="size-10 shrink-0 gap-2 bg-background px-0 text-muted-foreground shadow-none sm:w-auto sm:px-3 lg:min-w-44 lg:justify-start">
                    <Search aria-hidden="true" />
                    <span className="hidden sm:inline">{t("Find a page")}</span>
                    <kbd aria-hidden="true" className="ml-auto hidden rounded border bg-card px-1.5 py-0.5 font-sans text-[10px] lg:inline">Ctrl J</kbd>
                  </Button>
                </DialogTrigger>
                <DialogContent className="gap-0 overflow-hidden rounded-2xl p-0" aria-describedby={undefined}>
                  <DialogHeader className="px-5 pt-5 pb-3 text-left">
                    <DialogTitle>{t("Find a page")}</DialogTitle>
                  </DialogHeader>
                  <Command shouldFilter={false} className="rounded-none">
                    <CommandInput value={query} onValueChange={setQuery} aria-label={t("Search workspace pages")}
                      placeholder={t("Search workspace pages")} />
                    <CommandList className="p-2">
                      <CommandEmpty>{t("No matching pages.")}</CommandEmpty>
                      {matching.map(({ href, label, group, icon }) => (
                        <CommandItem key={href} value={href}
                          onSelect={() => { setSearchOpen(false); router.push(href); }}
                          className="cursor-pointer rounded-lg px-2.5 py-2.5">
                          <WorkspaceIcon href={href} icon={icon} className="size-4 text-muted-foreground" />
                          <span className="min-w-0 flex-1">{t(label)}</span>
                          {group && <span className="text-xs text-muted-foreground">{t(group)}</span>}
                        </CommandItem>
                      ))}
                    </CommandList>
                  </Command>
                </DialogContent>
              </Dialog>
            )}
            <PreferencesMenu showLabel />
            <WorkspaceAccount username={username} avatar={avatar} />
          </div>
        </div>
      </header>
      <main id="workspace-content" className={cn("mx-auto w-full px-4 py-6 sm:px-7 lg:px-8 lg:py-8", !fullWidth && "max-w-[96rem]")}>
        {children}
      </main>
    </div>
  </div>;
}
