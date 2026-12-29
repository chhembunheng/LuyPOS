import { NextResponse } from "next/server";
import {
  backendRequest, branchCookie, cookieOptions, employeeCookie, forbiddenOrigin, forwardResponse, unavailable, validMutationOrigin,
} from "@/lib/auth-proxy";

export async function POST(request: Request) {
  if (!validMutationOrigin(request)) return forbiddenOrigin();
  try {
    const response = await backendRequest("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: await request.text(),
    });
    if (!response.ok) return forwardResponse(response);
    const { token, expiresIn } = await response.json();
    if (typeof token !== "string" || !token || typeof expiresIn !== "number") return unavailable();

    const result = NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
    result.cookies.set(employeeCookie, token, cookieOptions(request, expiresIn));
    result.cookies.set(branchCookie, "", cookieOptions(request, 0));
    return result;
  } catch {
    return unavailable();
  }
}
