import { messages } from "./messages";

export const localeCookie = "luypos-locale";
export const themeCookie = "luypos-theme";
export const sidebarCookie = "luypos-sidebar";
export const sidebarGroupsCookie = "luypos-sidebar-groups";
export const locales = ["en", "km", "zh"] as const;
export type Locale = typeof locales[number];
export type Theme = "light" | "dark";
export type MessageValues = Record<string, string | number>;

export const languageNames: Record<Locale, string> = {
  en: "English",
  km: "ខ្មែរ",
  zh: "简体中文",
};

export function isLocale(value: unknown): value is Locale {
  return value === "en" || value === "km" || value === "zh";
}

export function readTheme(value: unknown): Theme | undefined {
  return value === "light" || value === "dark" ? value : undefined;
}

export function translate(locale: Locale, source: string, values?: MessageValues): string {
  const entry = Object.hasOwn(messages, source) ? messages[source] : undefined;
  const message = locale === "en" ? source : entry?.[locale] ?? source;
  return values ? message.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : placeholder) : message;
}


export function chooseLocale(requested: unknown, fallback: unknown, allowed: readonly string[]): Locale {
  if (isLocale(requested) && allowed.includes(requested)) return requested;
  if (isLocale(fallback) && allowed.includes(fallback)) return fallback;
  return locales.find(locale => allowed.includes(locale)) ?? "en";
}
