import { requirePermission } from "@/features/identity/session";
import { can } from "@/features/identity/access";
import { MenuManagement } from "@/features/identity/menu-order-editor";
import type { CapabilityNode, MenuManagementOptions } from "@/features/identity/role-types";
import { pageResponse, showPageStatus } from "@/features/errors/server";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";

export default async function MenuManagementPage() {
  const employee = await requirePermission("menu.view");
  if (employee.role !== "OWNER") await showPageStatus(403);
  const token = await getEmployeeToken();
  const [response, optionsResponse] = await Promise.all([pageResponse(backendRequest("/api/workspace/menu", {}, token)), pageResponse(backendRequest("/api/workspace/menu/options", {}, token))]);
  const catalog: CapabilityNode[] = await response.json();
  const options: MenuManagementOptions = await optionsResponse.json();
  return <MenuManagement catalog={catalog} options={options} canEdit={can(employee, "menu.update")} />;
}
