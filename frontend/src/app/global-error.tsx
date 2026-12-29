"use client";

import { useSyncExternalStore } from "react";
import { StatusScreen } from "@/features/errors/status-screen";
import { isLocale, localeCookie, readTheme, themeCookie } from "@/features/preferences/locale";
import { PreferencesProvider } from "@/features/preferences/provider";
import "./globals.css";

const subscribe = () => () => {};
const clientCookies = () => document.cookie;
const serverCookies = () => "";

export default function GlobalError() {
  const cookieString = useSyncExternalStore(subscribe, clientCookies, serverCookies);
  const cookies = new Map(cookieString.split("; ").map(cookie => [cookie.split("=")[0], cookie.slice(cookie.indexOf("=") + 1)]));
  const savedLocale = cookies.get(localeCookie);
  const locale = isLocale(savedLocale) ? savedLocale : "en";
  const theme = readTheme(cookies.get(themeCookie));
  return <html lang={locale} data-theme={theme} suppressHydrationWarning>
    <body><PreferencesProvider key={`${locale}-${theme}`} initialLocale={locale} initialTheme={theme}><StatusScreen status={500} refresh /></PreferencesProvider></body>
  </html>;
}
