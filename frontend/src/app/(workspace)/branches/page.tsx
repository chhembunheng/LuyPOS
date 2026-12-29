import { requireEmployee } from "@/features/identity/session";
import { can } from "@/features/identity/access";
import { showPageStatus, pageResponse } from "@/features/errors/server";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";
import { BranchManager, type Branch } from "@/features/restaurant-settings/branch-manager";

export default async function BranchesPage() {
  const employee = await requireEmployee();
  if (employee.role !== "OWNER" || !can(employee, "branch.view")) await showPageStatus(403);
  const response = await pageResponse(backendRequest("/api/branches", {}, await getEmployeeToken()));
  return <BranchManager initial={await response.json() as Branch[]} employee={employee} />;
}
