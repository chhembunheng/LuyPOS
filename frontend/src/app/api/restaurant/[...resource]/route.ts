import { NextResponse } from "next/server";
import { catalogProxyAllows } from "@/features/catalog/routes";
import { billingProxyAllows } from "@/features/billing/routes";
import { inventoryProxyAllows } from "@/features/inventory/routes";
import { financeProxyAllows } from "@/features/finance/routes";
import { diningProxyAllows } from "@/features/dining/routes";
import { staffOrderingAllows } from "@/features/ordering/routes";
import { roleProxyAllows } from "@/features/identity/role-routes";
import {
  backendRequest, forbiddenOrigin, forwardResponse, getEmployeeToken, unavailable, validMutationOrigin,
  branchHeader,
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
    (path === "branches" && ["GET", "POST"].includes(method)) ||
    (path === "branches/options" && method === "GET") ||
    (/^branches\/[1-9][0-9]*$/.test(path) && method === "PUT") ||
    (/^branches\/[1-9][0-9]*\/employees$/.test(path) && ["GET", "PUT"].includes(method)) ||
    roleProxyAllows(path, method) ||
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
    const displayedBranch = request.headers.get(branchHeader);
    if (displayedBranch && /^[1-9]\d{0,14}$/.test(displayedBranch)) {
      const headers = new Headers(init.headers);
      headers.set(branchHeader, displayedBranch);
      init.headers = headers;
    }
    return forwardResponse(await backendRequest(`/api/${path}${query}`, init, token));
  } catch {
    return unavailable();
  }
}

export { handle as GET, handle as POST, handle as PUT, handle as DELETE };
