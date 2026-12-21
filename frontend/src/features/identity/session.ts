import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";
import { can, type EmployeeSession } from "./access";

export const requireEmployee = cache(async (): Promise<EmployeeSession> => {
  const token = await getEmployeeToken();
  if (!token) redirect("/login");
  const response = await backendRequest("/api/auth/me", {}, token);
  if (response.status === 401) redirect("/login");
  if (!response.ok) throw new Error("Unable to verify the employee session.");
  return response.json();
});

export async function requirePermission(permission: string) {
  const employee = await requireEmployee();
  if (!can(employee, permission)) redirect("/dashboard");
  return employee;
}
