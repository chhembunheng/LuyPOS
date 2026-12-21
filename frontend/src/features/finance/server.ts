import "server-only";
import { notFound, redirect } from "next/navigation";
import { can, type EmployeeSession } from "@/features/identity/access";
import { reportOptions } from "./routes";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";

export async function financeRead<T>(path: string, query?: URLSearchParams): Promise<T> {
  const response = await backendRequest(`/api/${path}${query?.size ? `?${query}` : ""}`, {}, await getEmployeeToken());
  if (response.status === 204) return null as T;
  if (response.status === 404) notFound();
  if (response.status === 403) redirect("/dashboard");
  if (!response.ok) throw new Error("The finance workspace could not be loaded.");
  return response.json();
}

export type Search = Record<string, string | string[] | undefined>;

export function dateQuery(params: Search, pagination = false) {
  const query = new URLSearchParams();
  for (const key of ["from", "to"]) {
    const date = params[key];
    if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= "2000-01-01" && date <= "9998-12-31" &&
      !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date) query.set(key, date);
  }
  if (pagination && typeof params.page === "string" && /^\d{1,7}$/.test(params.page) &&
    Number(params.page) >= 1 && Number(params.page) <= 1000000) query.set("page", params.page);
  return query;
}

export function reportQuery(params: Search, kind: string) {
  const query = dateQuery(params);
  query.set("kind", kind);
  if (params.group === "week" || params.group === "month") query.set("group", params.group);
  return query;
}

export function allowedReport(employee: EmployeeSession, [kind, , permission]: typeof reportOptions[number]) {
  return can(employee, permission) && (kind !== "profit" || can(employee, "report.revenue"));
}

export function rangeTooLong(query: URLSearchParams) {
  const from = query.get("from");
  const to = query.get("to");
  return !!from && !!to && (from > to || Date.parse(to) - Date.parse(from) > 365 * 86400000);
}

