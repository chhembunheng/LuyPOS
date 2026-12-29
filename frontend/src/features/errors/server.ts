import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { networkErrorStatus, pagePathHeader, statusPagePath } from "./status";

export async function showPageStatus(status: number): Promise<never> {
  if (status === 404) notFound();
  redirect(statusPagePath(status, (await headers()).get(pagePathHeader)));
}

export async function pageResponse(request: Promise<Response>, allowedStatuses: number[] = []): Promise<Response> {
  let response: Response;
  try {
    response = await request;
  } catch (error) {
    return showPageStatus(networkErrorStatus(error));
  }
  if (!response.ok && !allowedStatuses.includes(response.status)) return showPageStatus(response.status);
  return response;
}
