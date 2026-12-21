export type Employee = {
  id: number;
  username: string;
  email: string;
  role: string | null;
  roleName: string | null;
  enabled: boolean;
  permissions: string[];
  excludedPermissions: string[];
};

export type EmployeePage = { items: Employee[]; total: number; page: number; pageSize: number };
export type PermissionOptions = {
  permissions: string[];
  presets: Record<string, string[]>;
  roles: { code: string; name: string }[];
};

export function applyPresets(current: string[], selected: string[], presets: PermissionOptions["presets"]) {
  return [...new Set([...current, ...selected.flatMap((preset) => presets[preset] ?? [])])].sort();
}
