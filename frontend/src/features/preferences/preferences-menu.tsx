"use client";

import { Languages, Monitor, Moon, Settings2, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { isLocale, languageNames, locales, readTheme, translate, type Locale } from "./locale";
import { usePreferences } from "./provider";

export function PreferencesMenu({ guestLocale, showLabel = false }: { guestLocale?: Locale; showLabel?: boolean }) {
  const preferences = usePreferences();
  const locale = guestLocale ?? preferences.locale;
  const t = (message: string) => translate(locale, message);
  const label = t(guestLocale ? "Appearance" : "Preferences");

  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button type="button" variant="outline" size={showLabel ? "default" : "icon"} aria-label={label}>
        {guestLocale ? <Sun aria-hidden="true" /> : <Settings2 aria-hidden="true" />}
        {showLabel && <span className="hidden sm:inline">{label}</span>}
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="min-w-48">
      <DropdownMenuLabel>{t("Appearance")}</DropdownMenuLabel>
      <DropdownMenuRadioGroup value={preferences.theme ?? "system"} onValueChange={value => preferences.setTheme(readTheme(value))}>
        <DropdownMenuRadioItem value="light"><Sun className="size-4" aria-hidden="true" /> {t("Light")}</DropdownMenuRadioItem>
        <DropdownMenuRadioItem value="dark"><Moon className="size-4" aria-hidden="true" /> {t("Dark")}</DropdownMenuRadioItem>
        <DropdownMenuRadioItem value="system"><Monitor className="size-4" aria-hidden="true" /> {t("System")}</DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>
      {!guestLocale && <>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="flex items-center gap-2"><Languages className="size-4" aria-hidden="true" /> {t("Language")}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={locale} onValueChange={value => { if (isLocale(value)) preferences.setLocale(value); }}>
          {locales.map(language => <DropdownMenuRadioItem key={language} value={language} lang={language}>
            {languageNames[language]}
          </DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </>}
    </DropdownMenuContent>
  </DropdownMenu>;
}

export function WorkspacePreferences() {
  const preferences = usePreferences();
  const t = (message: string) => translate(preferences.locale, message);
  const ThemeIcon = preferences.theme === "dark" ? Moon : preferences.theme === "light" ? Sun : Monitor;
  return <div className="flex shrink-0 items-center gap-0.5">
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" title={t("Language")} aria-label={t("Language")}
          className="size-9 shrink-0">
          <Languages aria-hidden="true" className="size-[19px]" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40 rounded-xl">
        <DropdownMenuLabel>{t("Language")}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={preferences.locale} onValueChange={value => { if (isLocale(value)) preferences.setLocale(value); }}>
          {locales.map(language => <DropdownMenuRadioItem key={language} value={language} lang={language}>{languageNames[language]}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" title={t("Appearance")} aria-label={t("Appearance")} className="size-9 shrink-0">
          <ThemeIcon aria-hidden="true" className="size-[19px]" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-36 rounded-xl">
        <DropdownMenuLabel>{t("Appearance")}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={preferences.theme ?? "system"} onValueChange={value => preferences.setTheme(readTheme(value))}>
          <DropdownMenuRadioItem value="light"><Sun className="size-4" />{t("Light")}</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark"><Moon className="size-4" />{t("Dark")}</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system"><Monitor className="size-4" />{t("System")}</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>;
}
