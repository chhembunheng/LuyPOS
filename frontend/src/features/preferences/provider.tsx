"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Toaster } from "sonner";
import { localeCookie, themeCookie, translate, type Locale, type MessageValues, type Theme } from "./locale";

type Preferences = {
  locale: Locale;
  theme?: Theme;
  setLocale: (locale: Locale) => void;
  setTheme: (theme?: Theme) => void;
};

const PreferencesContext = createContext<Preferences | null>(null);

export function savePreference(name: string, value: string, lifetime = 31536000) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${value}; Path=/; Max-Age=${lifetime}; SameSite=Lax${secure}`;
}

export function PreferencesProvider({ initialLocale, initialTheme, children }: {
  initialLocale: Locale;
  initialTheme?: Theme;
  children: ReactNode;
}) {
  const [locale, setLocale] = useState(initialLocale);
  const [theme, setTheme] = useState(initialTheme);

  return <PreferencesContext.Provider value={{
    locale,
    theme,
    setLocale: next => {
      savePreference(localeCookie, next);
      document.documentElement.lang = next;
      setLocale(next);
    },
    setTheme: next => {
      savePreference(themeCookie, next ?? "", next ? undefined : 0);
      if (next) document.documentElement.dataset.theme = next;
      else delete document.documentElement.dataset.theme;
      setTheme(next);
    },
  }}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context) throw new Error("PreferencesProvider is required");
  return context;
}

export function useMessages() {
  const { locale } = usePreferences();
  return useCallback((source: string, values?: MessageValues) => translate(locale, source, values), [locale]);
}

export function Message({ text, values }: { text: string; values?: MessageValues }) {
  return useMessages()(text, values);
}

export function PreferenceToaster() {
  const { theme } = usePreferences();
  return <Toaster theme={theme ?? "system"} richColors position="bottom-right" />;
}
