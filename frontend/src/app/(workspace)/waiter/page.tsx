import { WaiterDesk } from "@/features/fulfillment/waiter-desk";
import { staffData } from "@/features/fulfillment/server";
import type { QueueItem, RequestEntry } from "@/features/fulfillment/types";
import { can } from "@/features/identity/access";
import { requirePermission } from "@/features/identity/session";

export default async function WaiterPage() {
  const employee = await requirePermission("service.view");
  const [requests, ready] = await Promise.all([
    staffData<RequestEntry[]>("service-requests"),
    can(employee, "order.serve") ? staffData<QueueItem[]>("orders/ready") : Promise.resolve([]),
  ]);
  return <WaiterDesk employee={employee} initialRequests={requests} initialItems={ready} />;
}
