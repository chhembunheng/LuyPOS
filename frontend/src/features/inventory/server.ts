import "server-only";
import { pageResponse } from "@/features/errors/server";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";

export async function readInventory<T>(path: string, query?: URLSearchParams): Promise<T> {
  const suffix = query?.size ? `?${query}` : "";
  const response = await pageResponse(backendRequest(`/api/${path}${suffix}`, {}, await getEmployeeToken()));
  return response.json();
}

export type SearchParams = Record<string, string | string[] | undefined>;

export function inventoryQuery(values: SearchParams, keys: string[]) {
  const query = new URLSearchParams();
  for (const key of ["page", "search", ...keys]) {
    const value = values[key];
    if (typeof value !== "string" || !value) continue;
    if (["page", "productId", "supplierId"].includes(key) && (!/^\d+$/.test(value) || Number(value) < 1 || !Number.isSafeInteger(Number(value)))) continue;
    if (key === "page" && Number(value) > 1000000) continue;
    if (key === "search") query.set(key, value.slice(0, 100));
    else if (key === "lowStock" || key === "includeInactive") { if (value === "true") query.set(key, value); }
    else if (key === "kind") { if (/^(OPENING|PURCHASE|SALE|RETURN|ADJUSTMENT|DAMAGE|EXPIRED)$/.test(value)) query.set(key, value); }
    else if (key === "status") { if (/^(DRAFT|RECEIVED|CANCELLED)$/.test(value)) query.set(key, value); }
    else query.set(key, value);
  }
  return query;
}

