import { requirePermission } from "@/features/identity/session";
import { EmployeeManager } from "@/features/identity/employee-manager";
import type { EmployeePage, PermissionOptions } from "@/features/identity/employee-types";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";

export default async function EmployeesPage({ searchParams }: {
  searchParams: Promise<{ search?: string; page?: string }>;
}) {
  const session = await requirePermission("staff.view");
  const query = await searchParams;
  const search = typeof query.search === "string" ? query.search.slice(0, 100) : "";
  const page = typeof query.page === "string" && /^\d{1,6}$/.test(query.page) ? Math.max(1, Number(query.page)) : 1;
  const token = await getEmployeeToken();
  const params = new URLSearchParams({ search, page: String(page) });
  const [employeesResponse, permissionResponse] = await Promise.all([
    backendRequest(`/api/employees?${params}`, {}, token),
    session.role === "OWNER" ? backendRequest("/api/employees/permissions", {}, token) : null,
  ]);
  if (!employeesResponse.ok || (permissionResponse && !permissionResponse.ok)) {
    throw new Error("Unable to load employee data.");
  }
  const employees: EmployeePage = await employeesResponse.json();
  const options: PermissionOptions | null = permissionResponse
    ? { roles: (await permissionResponse.json() as PermissionOptions).roles } : null;
  return <EmployeeManager session={session} employees={employees} search={search} options={options} />;
}
