export type Role = { code: string; name: string; nameKh?: string | null; isBuiltIn: boolean; isProtected: boolean; permissions: string[]; employeeCount: number };

export function canDeleteRole(role: Role) {
  return !role.isProtected && role.employeeCount === 0;
}
export type CapabilityNode = {
  id: number;
  label: string;
  icon?: string | null;
  route?: string | null;
  customName?: boolean;
  slug?: string | null;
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
  const filtered = roles.filter(role => [role.name, role.nameKh ?? "", role.code].some(value => value.toLowerCase().includes(term)));
  if (sortBy === "name" || sortBy === "code" || sortBy === "isBuiltIn" || sortBy === "permissionCount" || sortBy === "employeeCount") {
    filtered.sort((first, second) => {
      const difference = sortBy === "permissionCount" ? first.permissions.length - second.permissions.length :
        sortBy === "employeeCount" ? first.employeeCount - second.employeeCount :
        sortBy === "isBuiltIn" ? Number(first.isBuiltIn) - Number(second.isBuiltIn) :
        sortBy === "name" ? (first.nameKh || first.name).localeCompare(second.nameKh || second.name) : first[sortBy].localeCompare(second[sortBy]);
      return descending ? -difference : difference;
    });
  }
  return { items: filtered.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total: filtered.length };
}

export type MenuManagementOptions = { routes: string[]; permissions: string[] };
export type MenuNodeRequest = { name: string; kind: CapabilityNode["kind"]; parentId: number | null; route: string | null; permission: string | null };

export function flattenMenuNodes(nodes: CapabilityNode[]): CapabilityNode[] {
  return nodes.flatMap(node => [node, ...flattenMenuNodes(node.children)]);
}

export function flattenMenuOrder(nodes: CapabilityNode[]): number[] {
  return nodes.flatMap(node => [node.id, ...flattenMenuOrder(node.children)]);
}

export function moveMenuNode(nodes: CapabilityNode[], id: number, direction: -1 | 1): CapabilityNode[] {
  const index = nodes.findIndex(node => node.id === id);
  if (index >= 0) {
    const other = index + direction;
    if (other < 0 || other >= nodes.length) return nodes;
    const result = [...nodes];
    [result[index], result[other]] = [result[other], result[index]];
    return result;
  }
  return nodes.map(node => ({ ...node, children: moveMenuNode(node.children, id, direction) }));
}

export function reorderMenuNode(nodes: CapabilityNode[], sourceId: number, targetId: number, position: "before" | "after"): CapabilityNode[] {
  if (sourceId === targetId) return nodes;
  const source = nodes.findIndex(node => node.id === sourceId);
  const target = nodes.findIndex(node => node.id === targetId);
  if (source >= 0 || target >= 0) {
    if (source < 0 || target < 0) return nodes;
    const result = [...nodes];
    const [moved] = result.splice(source, 1);
    const insertion = result.findIndex(node => node.id === targetId) + (position === "after" ? 1 : 0);
    result.splice(insertion, 0, moved);
    return result;
  }
  return nodes.map(node => ({ ...node, children: reorderMenuNode(node.children, sourceId, targetId, position) }));
}

export function setMenuNodeIcon(nodes: CapabilityNode[], id: number, icon: string | null): CapabilityNode[] {
  return nodes.map(node => node.id === id ? { ...node, icon } : { ...node, children: setMenuNodeIcon(node.children, id, icon) });
}

export function menuIconChanges(nodes: CapabilityNode[], baseline: CapabilityNode[]): { id: number; icon: string | null }[] {
  const flatten = (items: CapabilityNode[]): CapabilityNode[] => items.flatMap(node => [node, ...flatten(node.children)]);
  const saved = new Map(flatten(baseline).map(node => [node.id, node.icon ?? null]));
  return flatten(nodes).filter(node => (node.icon ?? null) !== saved.get(node.id)).map(node => ({ id: node.id, icon: node.icon ?? null }));
}
