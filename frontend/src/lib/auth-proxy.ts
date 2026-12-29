import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isSameOrigin } from "@/features/identity/origin";

export const employeeCookie = "luypos.employee";
export const branchCookie = "luypos.branch";
export const branchHeader = "X-LuyPOS-Branch";
const apiBaseUrl = process.env.API_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:5178";

export async function backendRequest(path: string, init: RequestInit = {}, token?: string, timeout = 10000) {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (headers.get("Authorization")?.startsWith("Bearer ") && !headers.has(branchHeader)) {
    const branch = (await cookies()).get(branchCookie)?.value;
    if (branch && /^[1-9]\d{0,14}$/.test(branch)) headers.set(branchHeader, branch);
  }
  const signal = AbortSignal.timeout(timeout);
  return fetch(`${apiBaseUrl}${path}`, { ...init, headers, cache: "no-store", redirect: "error",
    signal: init.signal ? AbortSignal.any([init.signal, signal]) : signal });
}

export function validMutationOrigin(request: Request) {
  return isSameOrigin(request, process.env.APP_ORIGIN);
}

export function cookieOptions(request: Request, maxAge: number) {
  return {
    httpOnly: true,
    secure: (process.env.APP_ORIGIN ?? request.headers.get("origin"))?.startsWith("https://") ?? true,
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

export function unavailable() {
  return NextResponse.json({ title: "The restaurant API is unavailable." }, { status: 502 });
}

export function forbiddenOrigin() {
  return NextResponse.json({ title: "Cross-site requests are forbidden." }, { status: 403 });
}

export function forwardResponse(response: Response) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  const contentType = response.headers.get("Content-Type");
  if (contentType) headers.set("Content-Type", contentType);
  for (const name of ["Content-Disposition", "Retry-After"]) {
    const value = response.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new NextResponse(response.body, { status: response.status, headers });
}

export async function getEmployeeToken() {
  return (await cookies()).get(employeeCookie)?.value;
}
