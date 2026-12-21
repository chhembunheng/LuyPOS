import { NextResponse } from "next/server";
import {
  backendRequest, cookieOptions, employeeCookie, forbiddenOrigin, getEmployeeToken, unavailable, validMutationOrigin,
} from "@/lib/auth-proxy";

export async function POST(request: Request) {
  if (!validMutationOrigin(request)) return forbiddenOrigin();
  try {
    const token = await getEmployeeToken();
    if (token) {
      const response = await backendRequest("/api/auth/logout", { method: "POST" }, token);
      if (!response.ok && response.status !== 401) return unavailable();
    }
    const result = new NextResponse(null, { status: 204 });
    result.cookies.set(employeeCookie, "", cookieOptions(request, 0));
    return result;
  } catch {
    return unavailable();
  }
}
