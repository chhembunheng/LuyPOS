import "server-only";
import { cookies } from "next/headers";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";
import { guestCookie } from "./routes";

export function diningQuery(input: Record<string, string | string[] | undefined>) {
  const query = new URLSearchParams();
  if (typeof input.search === "string" && input.search.trim()) query.set("search", input.search.trim().slice(0, 100));
  if (input.active === "true" || input.active === "false") query.set("active", input.active);
  if (typeof input.areaId === "string" && /^[1-9]\d{0,14}$/.test(input.areaId)) query.set("areaId", input.areaId);
  if (typeof input.page === "string" && /^[1-9]\d{0,5}$/.test(input.page)) query.set("page", input.page);
  return query;
}

export async function readDining<T>(resource: string, query?: URLSearchParams): Promise<T> {
  const response = await backendRequest(`/api/${resource}${query?.size ? `?${query}` : ""}`, {}, await getEmployeeToken());
  if (!response.ok) throw new Error("The dining workspace could not be loaded.");
  return response.json();
}

export async function guestApi(path: string, init: RequestInit = {}, authenticated = false) {
  const headers = new Headers(init.headers);
  if (authenticated) {
    const credential = (await cookies()).get(guestCookie)?.value;
    if (!credential) return new Response(null, { status: 401 });
    headers.set("Authorization", `Guest ${credential}`);
  }
  return backendRequest(`/api/guest/${path}`, { ...init, headers });
}
