import { redirect } from "next/navigation";
import { requirePermission } from "@/features/identity/session";
import { dashboardRoute, can } from "@/features/identity/access";
import { MenuManagement } from "@/features/identity/menu-order-editor";
import type { CapabilityNode, MenuManagementOptions } from "@/features/identity/role-types";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";

export default async function MenuManagementPage() {
  const employee = await requirePermission("menu.view");
  if (employee.role !== "OWNER") redirect(dashboardRoute);
  const token = await getEmployeeToken();
  const [response, optionsResponse] = await Promise.all([backendRequest("/api/workspace/menu", {}, token), backendRequest("/api/workspace/menu/options", {}, token)]);
  if (!response.ok || !optionsResponse.ok) throw new Error("Unable to load the menu catalog.");
  const catalog: CapabilityNode[] = await response.json();
  const options: MenuManagementOptions = await optionsResponse.json();
  return <MenuManagement catalog={catalog} options={options} canEdit={can(employee, "menu.update")} />;
}
