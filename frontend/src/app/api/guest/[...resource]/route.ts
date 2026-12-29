import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { guestCookie, publicMenuPath, qrTokenPattern, seatingJoinPath } from "@/features/dining/routes";
import { guestApi } from "@/features/dining/server";
import type { GuestSession } from "@/features/dining/types";
import type { Order } from "@/features/ordering/types";
import { guestOrderingAllows } from "@/features/ordering/routes";
import { cookieOptions, forbiddenOrigin, forwardResponse, unavailable, validMutationOrigin } from "@/lib/auth-proxy";

type Context = { params: Promise<{ resource: string[] }> };

export async function GET(request: Request, context: Context) {
  const parts = (await context.params).resource;
  try {
    const path = parts.join("/");
    if (guestOrderingAllows(path, "GET"))
      return forwardResponse(await guestApi(`${path}${new URL(request.url).search}`, {}, true));
    if (parts.length === 1 && parts[0] === "session") return forwardResponse(await guestApi("session", {}, true));
    if (parts.length === 2 && parts[0] === "tables" && qrTokenPattern.test(parts[1]))
      return forwardResponse(await guestApi(`tables/${parts[1]}`));
    if (parts.length === 3 && parts[0] === "tables" && parts[2] === "menu" && qrTokenPattern.test(parts[1]))
      return forwardResponse(await guestApi(`${publicMenuPath(parts[1])}${new URL(request.url).search}`));
    if (parts.length === 5 && parts[0] === "tables" && qrTokenPattern.test(parts[1]) && parts[2] === "menu" &&
        parts[3] === "products" && /^[1-9]\d*$/.test(parts[4]))
      return forwardResponse(await guestApi(path));
    return new NextResponse(null, { status: 404 });
  } catch {
    return unavailable();
  }
}

export async function POST(request: Request, context: Context) {
  if (!validMutationOrigin(request)) return forbiddenOrigin();
  const parts = (await context.params).resource;
  try {
    const path = parts.join("/");
    const publicOrder = parts[0] === "tables" && qrTokenPattern.test(parts[1] ?? "") &&
      (parts.length === 3 && parts[2] === "orders" ||
        parts.length === 4 && parts[2] === "orders" && parts[3] === "quote");
    if (publicOrder) {
      const body = await request.text();
      if (new TextEncoder().encode(body).length > 524288)
        return NextResponse.json({ title: "This order request is too large." }, { status: 413 });
      const response = await guestApi(path, { method: "POST", headers: { "Content-Type": "application/json" }, body });
      if (!response.ok || parts.length === 4) return forwardResponse(response);
      const { credential, session, order }: { credential: string; session: GuestSession; order: Order } = await response.json();
      const age = Math.ceil((Date.parse(session.expiresAt) - Date.now()) / 1000);
      if (!/^[0-9A-F]{64}$/.test(credential) || !Number.isFinite(age) || age <= 0) return unavailable();
      const result = NextResponse.json(order, { status: response.status, headers: { "Cache-Control": "no-store" } });
      result.cookies.set(guestCookie, credential, cookieOptions(request, age));
      return result;
    }
    if (guestOrderingAllows(path, "POST")) {
      const init: RequestInit = { method: "POST" };
      if (path !== "bill/request" && path !== "bill/cancel") {
        const body = await request.text();
        if (new TextEncoder().encode(body).length > 524288)
          return NextResponse.json({ title: "This order request is too large." }, { status: 413 });
        init.body = body;
        init.headers = { "Content-Type": "application/json" };
      }
      return forwardResponse(await guestApi(path, init, true));
    }
    if (parts.length === 1 && parts[0] === "logout") {
      const response = await guestApi("logout", { method: "POST" }, true);
      if (!response.ok && response.status !== 401) return forwardResponse(response);
      const result = new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
      result.cookies.set(guestCookie, "", cookieOptions(request, 0));
      return result;
    }

    if (parts.length !== 3 || parts[0] !== "seatings" || parts[2] !== "join" || !qrTokenPattern.test(parts[1]))
      return new NextResponse(null, { status: 404 });

    const current = (await cookies()).get(guestCookie)?.value;
    const response = await guestApi(seatingJoinPath(parts[1]), { method: "POST" }, Boolean(current));
    if (!response.ok) return forwardResponse(response);
    const { credential, session }: { credential: string; session: GuestSession } = await response.json();
    const age = Math.ceil((Date.parse(session.expiresAt) - Date.now()) / 1000);
    if (!/^[0-9A-F]{64}$/.test(credential) || !Number.isFinite(age) || age <= 0) return unavailable();
    if (current && current !== credential) {
      // Replacing a successful browser admission releases its previous guest credential.
      await guestApi("logout", { method: "POST" }, true).catch(() => undefined);
    }

    const result = NextResponse.json(session, { status: 201, headers: { "Cache-Control": "no-store" } });
    result.cookies.set(guestCookie, credential, cookieOptions(request, age));
    return result;
  } catch {
    return unavailable();
  }
}
