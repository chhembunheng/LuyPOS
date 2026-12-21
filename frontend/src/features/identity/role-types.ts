export type Role = { code: string; name: string; isBuiltIn: boolean; permissions: string[] };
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
