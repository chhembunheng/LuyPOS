import "server-only";
import { notFound, redirect } from "next/navigation";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";

export async function billingRead<T>(path: string): Promise<T> {
  const response = await backendRequest(`/api/${path}`, {}, await getEmployeeToken());
  if (response.status === 404) notFound();
  if (response.status === 403) redirect("/dashboard");
  if (!response.ok) throw new Error("The cashier workspace could not be loaded.");
  return response.json();
}

