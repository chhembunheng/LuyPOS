import "server-only";
import { requirePermission } from "@/features/identity/session";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";
import type { PreparationQueue, QueueName } from "./types";

export async function staffData<T>(resource: string): Promise<T> {
  const result = await backendRequest(`/api/${resource}`, {}, await getEmployeeToken());
  if (!result.ok) throw new Error("The live workspace could not be loaded.");
  return result.json();
}

export async function preparationData(queue: QueueName) {
  const employee = await requirePermission(`${queue}.view`);
  return { employee, initial: await staffData<PreparationQueue>(`preparation/${queue}`) };
}
