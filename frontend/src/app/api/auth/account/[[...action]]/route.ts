import { NextResponse } from "next/server";
import { backendRequest, forbiddenOrigin, forwardResponse, getEmployeeToken, unavailable, validMutationOrigin } from "@/lib/auth-proxy";

type Context = { params: Promise<{ action?: string[] }> };

async function handle(request: Request, context: Context) {
  const action = (await context.params).action?.join("/") ?? "";
  const method = request.method;
  const allowed = (action === "" && method === "GET") ||
    (action === "avatar" && ["GET", "PUT", "DELETE"].includes(method)) ||
    (action === "password" && method === "PUT");
  if (!allowed) return new NextResponse(null, { status: 404 });
  if (method !== "GET" && !validMutationOrigin(request)) return forbiddenOrigin();
  const token = await getEmployeeToken();
  if (!token) return new NextResponse(null, { status: 401 });
  try {
    const init: RequestInit = { method };
    if (method === "PUT") {
      if (action === "avatar") {
        if (Number(request.headers.get("content-length")) > 2 * 1024 * 1024 + 65536)
          return NextResponse.json({ title: "Choose a JPG, PNG or WebP image up to 2 MB." }, { status: 413 });
        const form = await request.formData();
        const image = form.get("image");
        if (!(image instanceof File) || image.size > 2 * 1024 * 1024)
          return NextResponse.json({ title: "Choose a JPG, PNG or WebP image up to 2 MB." }, { status: 400 });
        const body = new FormData();
        body.set("image", image);
        init.body = body;
      } else {
        init.headers = { "Content-Type": "application/json" };
        init.body = await request.text();
      }
    }
    const response = forwardResponse(await backendRequest(`/api/auth/account${action ? `/${action}` : ""}`, init, token));
    response.headers.set("X-Content-Type-Options", "nosniff");
    return response;
  } catch {
    return unavailable();
  }
}

export { handle as GET, handle as PUT, handle as DELETE };
