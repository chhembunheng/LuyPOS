import { NextResponse } from "next/server";
import { backendRequest, forbiddenOrigin, forwardResponse, getEmployeeToken, unavailable, validMutationOrigin } from "@/lib/auth-proxy";

export async function POST(request: Request) {
  if (!validMutationOrigin(request)) return forbiddenOrigin();
  const token = await getEmployeeToken();
  if (!token) return new NextResponse(null, { status: 401 });
  if (Number(request.headers.get("content-length")) > 2 * 1024 * 1024 + 65536) return new NextResponse(null, { status: 413 });
  try {
    const form = await request.formData();
    const image = form.get("image");
    if (!(image instanceof File) || image.size < 1 || image.size > 2 * 1024 * 1024)
      return NextResponse.json({ title: "Choose a JPG, PNG or WebP image up to 2 MB." }, { status: 400 });
    const body = new FormData();
    body.set("image", image);
    return forwardResponse(await backendRequest("/api/settings/logo", { method: "POST", body }, token));
  } catch {
    return unavailable();
  }
}
