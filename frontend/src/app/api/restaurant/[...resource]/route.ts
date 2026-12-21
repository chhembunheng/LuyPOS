import { NextResponse } from "next/server";
import { catalogProxyAllows } from "@/features/catalog/routes";
import { billingProxyAllows } from "@/features/billing/routes";
import { inventoryProxyAllows } from "@/features/inventory/routes";
import { financeProxyAllows } from "@/features/finance/routes";
import { diningProxyAllows } from "@/features/dining/routes";
import { staffOrderingAllows } from "@/features/ordering/routes";
import {
  backendRequest, forbiddenOrigin, forwardResponse, getEmployeeToken, unavailable, validMutationOrigin,
} from "@/lib/auth-proxy";

type Context = { params: Promise<{ resource: string[] }> };

async function handle(request: Request, context: Context) {
  const { resource } = await context.params;
  const path = resource.join("/");
  const method = request.method;
  const allowed =
    (path === "settings" && ["GET", "PUT"].includes(method)) ||
    (path === "employees" && ["GET", "POST"].includes(method)) ||
    (path === "employees/permissions" && method === "GET") ||
    (path === "roles" && ["GET", "POST"].includes(method)) ||
    (path === "roles/catalog" && method === "GET") ||
    (path === "roles/catalog/enable" && method === "POST") ||
    (/^roles\/CUSTOM_[0-9a-f]{32}$/.test(path) && method === "PUT") ||
    (/^employees\/[1-9][0-9]*(\/(access|status))?$/.test(path) && method === "PUT") ||
    catalogProxyAllows(path, method) || diningProxyAllows(path, method) || staffOrderingAllows(path, method) ||
    billingProxyAllows(path, method) || inventoryProxyAllows(path, method) || financeProxyAllows(path, method);
  if (!allowed) return new NextResponse(null, { status: 404 });
  if (method !== "GET" && !validMutationOrigin(request)) return forbiddenOrigin();
  const token = await getEmployeeToken();
  if (!token) return new NextResponse(null, { status: 401 });

  try {
    const query = new URL(request.url).search;
    const init: RequestInit = { method };
    if (method === "POST" || method === "PUT") {
      init.headers = { "Content-Type": "application/json" };
      init.body = await request.text();
    }
    return forwardResponse(await backendRequest(`/api/${path}${query}`, init, token));
  } catch {
    return unavailable();
  }
}

export { handle as GET, handle as POST, handle as PUT, handle as DELETE };
