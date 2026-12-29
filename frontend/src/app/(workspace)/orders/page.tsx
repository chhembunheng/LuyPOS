import { orderRoute } from "@/features/identity/access";
import { requirePermission } from "@/features/identity/session";
import { orderQuery } from "@/features/ordering/server";
import { StaffOrders } from "@/features/ordering/staff-orders";
import type { OrderPage, Query } from "@/features/ordering/types";
import { pageResponse } from "@/features/errors/server";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Query> }) {
  const session = await requirePermission(orderRoute.permission);
  const query = orderQuery(await searchParams);
  const response = await pageResponse(backendRequest(`/api/${orderRoute.resource}?${query}`, {}, await getEmployeeToken()));
  const result: OrderPage = await response.json();
  return <StaffOrders result={result} session={session} query={query.toString()} />;
}
