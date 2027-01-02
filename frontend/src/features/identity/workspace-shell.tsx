"use client";

import { Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { WorkspacePageTitleContext } from "@/components/page-header";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { sidebarCookie, sidebarGroupsCookie } from "@/features/preferences/locale";
import { WorkspacePreferences } from "@/features/preferences/preferences-menu";
import { savePreference, useMessages } from "@/features/preferences/provider";
import { activeWorkspace, dashboardRoute, orderedWorkspaceGroups, type WorkspaceGroup, type WorkspaceLink } from "./access";
import { menuManagementRoute } from "./role-routes";
import { cn } from "@/lib/utils";
import { WorkspaceAccount } from "./workspace-account";
import { accountRoute } from "./account-routes";
import { WorkspaceSidebar, WorkspaceSidebarDrawer } from "./workspace-sidebar";
import { BranchSelector, type BranchOption } from "./branch-selector";
import { notificationSources } from "./workspace-navbar";
import { WorkspaceNotifications } from "./workspace-notifications";
import { WorkspaceSearch } from "./workspace-search";
import { WorkspaceConnection } from "./workspace-connection";

export function WorkspaceShell({ links, username, displayName, displayNameEn, roleLabel, roleLabelEn, avatar, initialSidebarCollapsed, initialOpenGroup, children, branches = [], branchId = 1, favoritesCookie, initialFavorites }: {
  links: WorkspaceLink[];
  username: string;
  displayName?: string | null;
  displayNameEn?: string | null;
  roleLabelEn?: string | null;
  roleLabel: string;
  avatar?: string | null;
  initialSidebarCollapsed: boolean;
  initialOpenGroup?: WorkspaceGroup | null;
  children: ReactNode;
  branches?: BranchOption[];
  branchId?: number;
  favoritesCookie: string;
  initialFavorites: string[];
}) {
  const pathname = usePathname();
  const t = useMessages();
  const active = activeWorkspace(links, pathname);
  const atDashboard = pathname === dashboardRoute;
  const fullWidth = pathname === menuManagementRoute;
  const dashboardLabel = links.find(link => link.href === dashboardRoute)?.label ?? "Your workspace";
  const notifications = notificationSources(links);
  const [collapsed, setCollapsed] = useState(initialSidebarCollapsed);
  const [favorites, setFavorites] = useState(initialFavorites);
  const [badgeState, setBadgeState] = useState<{ branchId: number; counts: Record<string, number> }>({ branchId, counts: {} });
  const updateBadges = useCallback((counts: Record<string, number>) => setBadgeState({ branchId, counts }), [branchId]);
  const activeGroup = active?.groupKey ?? active?.group;
  const [sidebarSelection, setSidebarSelection] = useState(() => {
    const fallback = initialOpenGroup === undefined
      ? orderedWorkspaceGroups(links).find(group => group !== undefined) ?? null
      : initialOpenGroup;
    return { pathname, activeGroup, group: activeGroup ?? fallback };
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  // Reselect on navigation so manual toggles still work while staying on a page.
  if (sidebarSelection.pathname !== pathname || sidebarSelection.activeGroup !== activeGroup) {
    setSidebarSelection({ pathname, activeGroup, group: activeGroup ?? sidebarSelection.group });
  }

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

  function toggleFavorite(href: string) {
    const next = favorites.includes(href) ? favorites.filter(item => item !== href) : [...favorites, href];
    setFavorites(next);
    savePreference(favoritesCookie, next.join(","));
  }

  const toggleLabel = t(collapsed ? "Expand sidebar" : "Collapse sidebar");
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const sidebar = { links, active: active?.href, openGroup: sidebarSelection.group, onOpenGroupChange: changeOpenGroup, favorites, onToggleFavorite: toggleFavorite, badges: badgeState.branchId === branchId ? badgeState.counts : {} };

  return <div className="flex min-h-dvh bg-background text-foreground">
    <WorkspaceSidebar {...sidebar} collapsed={collapsed} />
    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-30 bg-card [&_button]:focus-visible:ring-1 [&_button]:focus-visible:ring-inset [&_button]:focus-visible:ring-offset-0">
        <div className={cn("mx-auto grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 px-3 sm:px-5 lg:flex lg:min-h-[63px] lg:gap-3 xl:px-6", !fullWidth && "max-w-[96rem]")}>
          <div className="order-1 flex min-w-0 items-center gap-2 py-3 lg:flex-1 lg:py-0">
            <Button type="button" variant="ghost" size="icon"
              aria-label={toggleLabel} title={toggleLabel} aria-expanded={!collapsed}
              aria-controls="workspace-sidebar" onClick={toggleSidebar}
              className="hidden size-9 shrink-0 lg:inline-flex">
              <ToggleIcon aria-hidden="true" />
            </Button>
            <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
              <DialogTrigger asChild>
                <Button type="button" variant="ghost" size="icon" aria-label={t("Open navigation")} title={t("Open navigation")}
                  className="size-9 shrink-0 lg:hidden">
                  <Menu aria-hidden="true" />
                </Button>
              </DialogTrigger>
              <WorkspaceSidebarDrawer {...sidebar} onNavigate={() => setMobileOpen(false)} />
            </Dialog>
            <nav aria-label={t("Page navigation")} className="min-w-0 text-sm">
              <ol className="flex min-w-0 items-center gap-2">
                <li className="truncate text-sm font-semibold sm:text-base" aria-current="page">{t(pathname === accountRoute ? "My account" : atDashboard ? dashboardLabel : active?.label ?? "Workspace")}</li>
              </ol>
            </nav>
          </div>

          <div className={cn("order-3 col-span-2 flex min-w-0 items-center justify-between gap-2 pb-2 lg:order-2 lg:justify-end lg:pb-0", branches.length <= 1 && "hidden")}>
            <BranchSelector branches={branches} active={branchId} />
          </div>
          <div className="order-2 flex shrink-0 items-center gap-1 lg:order-3 lg:gap-2">
            {links.length > 0 && <WorkspaceSearch key={branchId} links={links} branchId={branchId} mobileOpen={mobileOpen} />}
            <WorkspaceConnection />
            {(notifications.orders || notifications.service || links.some(link => link.href === "/kitchen" || link.href === "/bar")) && <WorkspaceNotifications key={branchId} {...notifications} kitchen={links.some(link => link.href === "/kitchen")} bar={links.some(link => link.href === "/bar")} branchId={branchId} onCounts={updateBadges} />}
            <WorkspacePreferences />
            <WorkspaceAccount username={username} displayName={displayName} displayNameEn={displayNameEn} role={roleLabel} roleEn={roleLabelEn} avatar={avatar} />
          </div>
        </div>
      </header>
      <main id="workspace-content" className={cn("mx-auto w-full px-4 py-6 sm:px-7 lg:px-8 lg:py-8", !fullWidth && "max-w-[96rem]")}>
        <WorkspacePageTitleContext.Provider value={active?.href === pathname ? t(active.label) : undefined}>{children}</WorkspacePageTitleContext.Provider>
      </main>
    </div>
  </div>;
}
