import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { guestCookie } from "@/features/dining/routes";
import { backendRequest, forbiddenOrigin, forwardResponse, getEmployeeToken, unavailable, validMutationOrigin } from "@/lib/auth-proxy";

type Context = { params: Promise<{ path: string[] }> };

async function proxy(request: Request, context: Context) {
  const [audience, operation, extra] = (await context.params).path;
  if ((audience !== "staff" && audience !== "guest") || extra ||
    (operation && (operation !== "negotiate" || request.method !== "POST")))
    return new NextResponse(null, { status: 404 });

  if (request.method !== "GET" && !validMutationOrigin(request)) return forbiddenOrigin();
  const token = audience === "guest" ? (await cookies()).get(guestCookie)?.value : await getEmployeeToken();
  if (!token) return new NextResponse(null, { status: 401 });

  const headers = new Headers({ Authorization: `${audience === "guest" ? "Guest" : "Bearer"} ${token}` });
  const contentType = request.headers.get("Content-Type");
  if (contentType) headers.set("Content-Type", contentType);
  const init: RequestInit = { headers, method: request.method, signal: request.signal };
  if (request.method === "POST") init.body = await request.arrayBuffer();
  try {
    return forwardResponse(await backendRequest(
      `/hubs/${audience}${operation ? "/negotiate" : ""}${new URL(request.url).search}`, init, undefined, 30000));
  } catch {
    return unavailable();
  }
}

export { proxy as GET, proxy as POST, proxy as DELETE };
