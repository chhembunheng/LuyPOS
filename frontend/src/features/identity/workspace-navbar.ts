import { diningRoutes, orderRoute, type WorkspaceLink } from "./access.ts";
import { invoiceRoute, waiterRoute } from "../billing/routes.ts";

export function searchSources(links: WorkspaceLink[]) {
  return {
    tables: links.some(link => link.href === diningRoutes.tables.page),
    orders: links.some(link => link.href === orderRoute.page),
    invoices: links.some(link => link.href === invoiceRoute),
  };
}

export function orderSearchPath(number: string) {
  return orderRoute.page + "?" + new URLSearchParams({ search: number });
}

export function tableSearchPath(number: string) {
  return diningRoutes.tables.page + "?" + new URLSearchParams({ search: number });
}

export function waitingMinutes(createdAt: string, now: number) {
  const elapsed = (now - Date.parse(createdAt)) / 60000;
  return Number.isFinite(elapsed) ? Math.max(0, Math.floor(elapsed)) : 0;
}

export function connectionState(status: number) {
  if (status === 204) return "online";
  if (status === 401 || status === 403) return "session";
  return "offline";
}

export function notificationSources(links: WorkspaceLink[]) {
  return {
    orders: links.some(link => link.href === orderRoute.page),
    service: links.some(link => link.href === waiterRoute),
  };
}

export function pendingServiceCount(requests: { status: string }[]) {
  return requests.filter(request => request.status === "PENDING").length;
}
