import type { ReactNode } from "react";
import { getWorkspaceLinks } from "@/features/identity/access";
import { requireEmployee } from "@/features/identity/session";
import { WorkspaceShell } from "@/features/identity/workspace-shell";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const employee = await requireEmployee();
  return (
    <WorkspaceShell links={getWorkspaceLinks(employee)} username={employee.username}>
      {children}
    </WorkspaceShell>
  );
}
