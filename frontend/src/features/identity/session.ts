import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { pageResponse, showPageStatus } from "@/features/errors/server";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";
import { can, type EmployeeSession } from "./access";

export const requireEmployee = cache(async (): Promise<EmployeeSession> => {
  const token = await getEmployeeToken();
  if (!token) redirect("/login");
  const response = await pageResponse(backendRequest("/api/auth/me", {}, token), [401]);
  if (response.status === 401) await showPageStatus(401);
  return response.json();
});

export async function requirePermission(permission: string) {
  const employee = await requireEmployee();
  if (!can(employee, permission)) await showPageStatus(403);
  return employee;
}
