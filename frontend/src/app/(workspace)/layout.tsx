import type { ReactNode } from "react";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";
import type { CapabilityNode } from "@/features/identity/role-types";
import { cookies } from "next/headers";
import { getWorkspaceLinks, orderedWorkspaceLinks } from "@/features/identity/access";
import { requireEmployee } from "@/features/identity/session";
import { WorkspaceShell } from "@/features/identity/workspace-shell";
import { sidebarCookie, sidebarGroupsCookie } from "@/features/preferences/locale";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const employee = await requireEmployee();
  const menu = await backendRequest("/api/workspace/menu", {}, await getEmployeeToken()).catch(() => null);
  const links = menu?.ok ? orderedWorkspaceLinks(employee, await menu.json() as CapabilityNode[]) : getWorkspaceLinks(employee);
  const preferences = await cookies();
  const collapsed = preferences.get(sidebarCookie)?.value === "collapsed";
  const savedGroup = preferences.get(sidebarGroupsCookie)?.value;
  // Older preferences list groups in the order they were opened.
  const lastOpenGroup = savedGroup?.split(".").reverse()
    .map(name => links.find(link => (link.groupKey ?? link.group) === name || link.group === name))
    .map(link => link?.groupKey ?? link?.group)
    .find(group => group !== undefined);

  return (
    <WorkspaceShell links={links} username={employee.username}
      initialSidebarCollapsed={collapsed} initialOpenGroup={savedGroup === "" ? null : lastOpenGroup}>
      {children}
    </WorkspaceShell>
  );
}
