import "server-only";
import { chooseLocale } from "@/features/preferences/locale";
import { redirect } from "next/navigation";
import { pageResponse } from "@/features/errors/server";
import { guestSessionPage, publicMenuPath, qrTokenPattern } from "@/features/dining/routes";
import { cookies } from "next/headers";
import { guestCookie } from "@/features/dining/routes";
import { notFound } from "next/navigation";
import { guestApi } from "@/features/dining/server";
import type { GuestLocale } from "./routes";
import type { MenuContext, OrderingContext, PublicMenu, Query } from "./types";

export function publicTableQr(value: unknown) {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !qrTokenPattern.test(value)) notFound();
  return value;
}

export async function readPublicContext(token: string): Promise<OrderingContext> {
  const result = await pageResponse(guestApi(`tables/${token}/ordering`, {}, Boolean((await cookies()).get(guestCookie))));
  return result.json();
}

export async function readOrderingContext(token?: string): Promise<OrderingContext> {
  if (!token) return readGuestOrdering<OrderingContext>("ordering");
  const context = await readPublicContext(token);
  return { ...context, cartKey: `qr-${token}`, tableQr: token };
}

export async function readOrderingProduct<T>(id: string, token?: string): Promise<T> {
  if (!token) return readGuestOrdering<T>(`menu/products/${id}`);
  const result = await pageResponse(guestApi(`tables/${token}/menu/products/${id}`));
  return result.json();
}

export async function readGuestOrdering<T>(path: string): Promise<T> {
  const result = await pageResponse(guestApi(path, {}, true), [401]);
  if (result.status === 401) redirect(guestSessionPage);
  return result.json();
}

export async function readPublicMenu(token: string, query: URLSearchParams): Promise<PublicMenu> {
  const result = await pageResponse(guestApi(`${publicMenuPath(token)}?${query}`));
  return result.json();
}

export function orderQuery(input: Query) {
  const result = new URLSearchParams();
  for (const key of ["page", "categoryId", "sessionId"]) {
    const value = input[key];
    if (typeof value === "string" && /^[1-9]\d{0,14}$/.test(value) && (key !== "page" || Number(value) <= 1000000)) result.set(key, value);
  }
  for (const key of ["search", "table"]) {
    const value = input[key];
    if (typeof value === "string" && value.trim()) result.set(key, value.trim().slice(0, key === "table" ? 32 : 100));
  }
  if (typeof input.status === "string" && /^(PENDING|CONFIRMED|PREPARING|READY|SERVED|COMPLETED|REJECTED|CANCELLED)$/.test(input.status))
    result.set("status", input.status);
  return result;
}

export function guestLanguage(context: MenuContext, requested: unknown): GuestLocale {
  return chooseLocale(requested, context.defaultLanguage, context.enabledLanguages);
}
