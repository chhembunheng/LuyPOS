import "server-only";
import { chooseLocale } from "@/features/preferences/locale";
import { notFound, redirect } from "next/navigation";
import { guestSessionPage, publicMenuPath } from "@/features/dining/routes";
import { guestApi } from "@/features/dining/server";
import type { GuestLocale } from "./routes";
import type { MenuContext, PublicMenu, Query } from "./types";

export async function readGuestOrdering<T>(path: string): Promise<T> {
  const result = await guestApi(path, {}, true);
  if (result.status === 401) redirect(guestSessionPage);
  if (result.status === 404) notFound();
  if (!result.ok) throw new Error("The table order could not be loaded.");
  return result.json();
}

export async function readPublicMenu(token: string, query: URLSearchParams): Promise<PublicMenu> {
  const result = await guestApi(`${publicMenuPath(token)}?${query}`);
  if (result.status === 404) notFound();
  if (!result.ok) throw new Error("The menu could not be loaded.");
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
