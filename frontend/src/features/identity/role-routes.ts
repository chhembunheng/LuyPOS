export const rolesApi = "/api/restaurant/roles";
export const menuManagementRoute = "/menu-management";
export const menuManagementApi = "/api/restaurant/workspace/menu";
export const menuNodeApi = (id?: number) => `${menuManagementApi}/nodes${id ? `/${id}` : ""}`;
export const roleApi = (code: string) => `${rolesApi}/${encodeURIComponent(code)}`;

export function roleProxyAllows(path: string, method: string) {
  if (path === "workspace/menu") return method === "GET" || method === "PUT";
  if (path === "workspace/menu/options") return method === "GET";
  if (path === "workspace/menu/nodes") return method === "POST";
  if (/^workspace\/menu\/nodes\/[1-9][0-9]*$/.test(path)) return method === "PUT" || method === "DELETE";
  if (path === "roles") return method === "GET" || method === "POST";
  if (path === "roles/catalog") return method === "GET";
  if (path === "roles/catalog/order") return method === "PUT";
  if (path === "roles/catalog/enable") return method === "POST";
  return /^roles\/(?:OWNER|ADMIN|ADMINISTRATOR|STAFF|CUSTOM_[0-9a-f]{32})$/.test(path) && ["PUT", "DELETE"].includes(method);
}
