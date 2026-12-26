export type Role = { code: string; name: string; isBuiltIn: boolean; isProtected: boolean; permissions: string[] };
export type CapabilityNode = {
  label: string;
  kind: "MODULE" | "SUBMODULE" | "PAGE" | "PAGE_ACTION";
  permission: string | null;
  canAssign: boolean;
  isEnabled?: boolean;
  canEnable?: boolean;
  children: CapabilityNode[];
};

export function assignablePermissions(node: CapabilityNode): string[] {
  const descendants = node.children.flatMap(assignablePermissions);
  return node.permission && node.canAssign ? [node.permission, ...descendants] : descendants;
}

export function disabledCapabilities(nodes: CapabilityNode[]): CapabilityNode[] {
  return nodes.flatMap(node => [...(node.canEnable ? [node] : []), ...disabledCapabilities(node.children)]);
}

export function roleTablePage(roles: Role[], page: number, pageSize: number, search = "", sortBy = "", descending = false) {
  const term = search.trim().toLowerCase();
  const filtered = roles.filter(role => [role.name, role.code].some(value => value.toLowerCase().includes(term)));
  if (sortBy === "name" || sortBy === "code" || sortBy === "isBuiltIn" || sortBy === "permissionCount") {
    filtered.sort((first, second) => {
      const difference = sortBy === "permissionCount" ? first.permissions.length - second.permissions.length :
        sortBy === "isBuiltIn" ? Number(first.isBuiltIn) - Number(second.isBuiltIn) : first[sortBy].localeCompare(second[sortBy]);
      return descending ? -difference : difference;
    });
  }
  return { items: filtered.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total: filtered.length };
}
