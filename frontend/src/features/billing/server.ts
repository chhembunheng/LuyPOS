import "server-only";
import { pageResponse } from "@/features/errors/server";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";

export async function billingRead<T>(path: string): Promise<T> {
  const response = await pageResponse(backendRequest(`/api/${path}`, {}, await getEmployeeToken()));
  return response.json();
}

