import "server-only";
import { requirePermission } from "@/features/identity/session";
import { pageResponse } from "@/features/errors/server";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";
import type { PreparationQueue, QueueName } from "./types";

export async function staffData<T>(resource: string): Promise<T> {
  const result = await pageResponse(backendRequest(`/api/${resource}`, {}, await getEmployeeToken()));
  return result.json();
}

export async function preparationData(queue: QueueName) {
  const employee = await requirePermission(`${queue}.view`);
  return { employee, initial: await staffData<PreparationQueue>(`preparation/${queue}`) };
}
