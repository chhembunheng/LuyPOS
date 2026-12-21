import type { Metadata } from "next";
import { cookies } from "next/headers";
import { isLocale, localeCookie, readTheme, themeCookie } from "@/features/preferences/locale";
import { PreferenceToaster, PreferencesProvider } from "@/features/preferences/provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "LuyPOS",
  description: "LuyPOS restaurant workspace",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const preferences = await cookies();
  const savedLocale = preferences.get(localeCookie)?.value;
  const locale = isLocale(savedLocale) ? savedLocale : "en";
  const theme = readTheme(preferences.get(themeCookie)?.value);

  return (
    <html
      lang={locale}
      data-theme={theme}
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">
        <PreferencesProvider initialLocale={locale} initialTheme={theme}>
          {children}
          <PreferenceToaster />
        </PreferencesProvider>
      </body>
    </html>
  );
}
