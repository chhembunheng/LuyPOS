import { NextResponse } from "next/server";
import { backendRequest, forwardResponse, unavailable } from "@/lib/auth-proxy";

export async function GET(_request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  if (!/^[a-f0-9]{32}\.(jpg|png|webp)$/.test(filename)) return new NextResponse(null, { status: 404 });
  try {
    const response = forwardResponse(await backendRequest(`/api/settings/logo/${filename}`));
    response.headers.set("X-Content-Type-Options", "nosniff");
    return response;
  } catch {
    return unavailable();
  }
}
