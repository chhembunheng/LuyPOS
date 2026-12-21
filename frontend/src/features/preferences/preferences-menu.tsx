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
