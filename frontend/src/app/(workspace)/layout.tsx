import type { ReactNode } from "react";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";
import type { CapabilityNode } from "@/features/identity/role-types";
import { cookies } from "next/headers";
import { getWorkspaceLinks, orderedWorkspaceLinks } from "@/features/identity/access";
import { requireEmployee } from "@/features/identity/session";
import { WorkspaceShell } from "@/features/identity/workspace-shell";
import type { AccountProfile } from "@/features/identity/account-routes";
import type { BranchOption } from "@/features/identity/branch-selector";
import { sidebarCookie, sidebarGroupsCookie } from "@/features/preferences/locale";
import { simpleSidebarLinks } from "@/features/identity/sidebar-menu";
import { legacyCatalogPageRoutes } from "@/features/catalog/routes";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const employee = await requireEmployee();
  const token = await getEmployeeToken();
  const [menu, branchResponse, profileResponse] = await Promise.all([
    backendRequest("/api/workspace/menu", {}, token).catch(() => null),
    backendRequest("/api/branches/options", {}, token).catch(() => null),
    backendRequest("/api/auth/account", {}, token).catch(() => null),
  ]);
  const profile: AccountProfile | null = profileResponse?.ok ? await profileResponse.json() : null;
  const branches: BranchOption[] = branchResponse?.ok ? await branchResponse.json() : [];
  const links = menu?.ok ? orderedWorkspaceLinks(employee, await menu.json() as CapabilityNode[]) : simpleSidebarLinks(getWorkspaceLinks(employee));
  const preferences = await cookies();
  const collapsed = preferences.get(sidebarCookie)?.value === "collapsed";
  const savedGroup = preferences.get(sidebarGroupsCookie)?.value;
  const favoritesCookie = `luypos-favorites-${employee.id}`;
  const initialFavorites = [...new Set((preferences.get(favoritesCookie)?.value ?? "").split(",").filter(Boolean)
    .map(href => legacyCatalogPageRoutes.find(route => route.source === href)?.destination ?? href))];
  // Older preferences list groups in the order they were opened.
  const lastOpenGroup = savedGroup?.split(".").reverse()
    .map(name => links.find(link => (link.groupKey ?? link.group) === name || link.group === name))
    .map(link => link?.groupKey ?? link?.group)
    .find(group => group !== undefined);

  return (
    <WorkspaceShell links={links} username={employee.username} displayName={profile?.displayName} displayNameEn={profile?.displayNameEn} roleLabelEn={profile?.role} roleLabel={profile?.roleKh || profile?.role || (employee.role === "OWNER" ? "Owner" : "Staff")} avatar={employee.avatar} branches={branches} branchId={employee.branchId}
      initialSidebarCollapsed={collapsed} initialOpenGroup={savedGroup === "" ? null : lastOpenGroup} favoritesCookie={favoritesCookie} initialFavorites={initialFavorites}>
      {children}
    </WorkspaceShell>
  );
}
