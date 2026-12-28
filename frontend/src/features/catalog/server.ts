import "server-only";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";
import type { QueryParams } from "./types";

export async function readCatalog<T>(resource: string, query?: URLSearchParams): Promise<T> {
  const response = await backendRequest(`/api/${resource}${query?.size ? `?${query}` : ""}`, {}, await getEmployeeToken());
  if (!response.ok) throw new Error("The catalog could not be loaded.");
  return response.json();
}

export function catalogQuery(input: QueryParams) {
  const query = new URLSearchParams();
  if (typeof input.search === "string" && input.search.trim()) query.set("search", input.search.trim().slice(0, 100));
  if (input.active === "true" || input.active === "false") query.set("active", input.active);
  if (typeof input.page === "string" && /^[1-9]\d{0,5}$/.test(input.page)) query.set("page", input.page);
  if (typeof input.pageSize === "string" && /^(?:[1-9]|[1-9]\d|100)$/.test(input.pageSize)) query.set("pageSize", input.pageSize);
  for (const key of ["categoryId", "stationId"] as const) {
    if (typeof input[key] === "string" && /^[1-9]\d{0,14}$/.test(input[key])) query.set(key, input[key]);
  }
  return query;
}
