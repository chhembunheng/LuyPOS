import { requirePermission } from "@/features/identity/session";
import { RoleManager } from "@/features/identity/role-manager";
import type { CapabilityNode, Role } from "@/features/identity/role-types";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";

export default async function RolesPage() {
  await requirePermission("role.manage");
  const token = await getEmployeeToken();
  const [roles, catalog] = await Promise.all([
    backendRequest("/api/roles", {}, token),
    backendRequest("/api/roles/catalog", {}, token),
  ]);
  if (!roles.ok || !catalog.ok) throw new Error("Unable to load the permission catalog.");
  const roleData: Role[] = await roles.json();
  const capabilityData: CapabilityNode[] = await catalog.json();
  return <RoleManager roles={roleData} catalog={capabilityData} />;
}
