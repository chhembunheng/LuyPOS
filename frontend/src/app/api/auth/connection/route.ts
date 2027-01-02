import { NextResponse } from "next/server";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";

export async function GET() {
  const token = await getEmployeeToken();
  if (!token) return new NextResponse(null, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    const response = await backendRequest("/api/auth/me", {}, token, 5000);
    return new NextResponse(null, { status: response.ok ? 204 : response.status === 401 || response.status === 403 ? response.status : 503,
      headers: { "Cache-Control": "no-store" } });
  } catch {
    return new NextResponse(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
