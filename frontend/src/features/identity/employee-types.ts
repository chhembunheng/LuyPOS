export type Employee = {
  id: number;
  username: string;
  email: string;
  role: string | null;
  roleName: string | null;
  roles?: string[];
  roleNames?: string[];
  enabled: boolean;
  permissions: string[];
  excludedPermissions: string[];
};

export type EmployeePage = { items: Employee[]; total: number; page: number; pageSize: number };
export type PermissionOptions = {
  roles: { code: string; name: string }[];
};

export function roleAccess(role: string) {
  return { role, permissions: [], excludedPermissions: [] };
}

export function employeeRolesAccess(roles: string[]) {
  return { ...roleAccess(roles[0] ?? ""), roles };
}
