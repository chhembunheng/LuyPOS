import { NextRequest, NextResponse } from "next/server";
import { pagePathHeader, safeReturnPath } from "@/features/errors/status";

export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.delete(pagePathHeader);
  const path = safeReturnPath(request.nextUrl.pathname + request.nextUrl.search);
  if (path) headers.set(pagePathHeader, path);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!api/|_next/|status/|.*\\.[^/]+$).*)"],
};
