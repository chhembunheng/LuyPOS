import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { isLocale, languageNames, translate, type Locale } from "@/features/preferences/locale";
import { PreferencesMenu } from "@/features/preferences/preferences-menu";
import { guestSessionPage } from "@/features/dining/routes";
import { GuestNav } from "./guest-nav";
import { guestHref, type GuestLocale } from "./routes";
import type { Amounts, OrderingContext } from "./types";

export function GuestFrame({ context, lang, page, active = page, children }: {
  context: OrderingContext; lang: GuestLocale; page: string; active?: string; children: ReactNode;
}) {
  return <main lang={lang} className="min-h-dvh bg-background pb-28 text-foreground">
    <header className="border-b border-input/60 bg-card">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-4">
        <div className="flex items-center gap-3">
          {context.logoUrl && <Image width={44} height={44} alt="" src={context.logoUrl} unoptimized
            referrerPolicy="no-referrer" className="size-11 rounded-md object-contain" />}
          <div>
            <p className="font-semibold">{lang === "km" ? context.restaurantNameKh : context.restaurantNameEn}</p>
            <Link className="text-sm text-muted-foreground underline" href={guestHref(guestSessionPage, lang)}>{translate(lang, "Table")} {context.tableNumber}</Link>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <GuestLanguages languages={context.enabledLanguages} locale={lang} href={language => guestHref(page, language)} />
          <PreferencesMenu guestLocale={lang} />
        </div>
      </div>
    </header>
    <div className="mx-auto max-w-3xl px-4 pt-6">{children}</div>
    <GuestNav cartKey={context.cartKey} lang={lang} active={active} />
  </main>;
}

export function GuestLanguages({ languages, locale, href }: {
  languages: readonly string[];
  locale: Locale;
  href: (language: Locale) => string;
}) {
  const allowed = languages.filter(isLocale);
  if (allowed.length < 2) return null;

  return <nav className="flex flex-wrap gap-3 text-sm" aria-label={translate(locale, "Language")}>
    {allowed.map(language => <Link key={language} href={href(language)} lang={language}
      aria-current={language === locale ? "page" : undefined}
      className={language === locale ? "font-semibold text-accent-foreground" : "underline"}>
      {languageNames[language]}
    </Link>)}
  </nav>;
}

export function localized(lang: GuestLocale, name: string, khmer: string | null | undefined) {
  return lang === "km" && khmer ? khmer : name;
}

export function formatMoney(amount: number, currency: string, locale: GuestLocale) {
  return new Intl.NumberFormat(locale, { style: "currency", currency,
    minimumFractionDigits: currency === "KHR" ? 0 : 2, maximumFractionDigits: currency === "KHR" ? 0 : 2 }).format(amount);
}

export function Totals({ amounts, currency, lang }: { amounts: Amounts; currency: string; lang: GuestLocale }) {
  return <dl className="grid gap-2 text-sm">
    {[
      [translate(lang, "Subtotal"), amounts.subtotal],
      [translate(lang, "Tax"), amounts.tax],
      [translate(lang, "Service charge"), amounts.serviceCharge],
      [translate(lang, "Total"), amounts.total],
    ].map(([label, amount], index) => <div key={label} className={`flex justify-between gap-2 ${index === 3 ? "border-t pt-2 text-base font-semibold" : ""}`}>
      <dt>{label}</dt><dd>{formatMoney(Number(amount), currency, lang)}</dd>
    </div>)}
  </dl>;
}

export function orderStatus(status: string, lang: GuestLocale) {
  const names: Record<string, string> = {
    PENDING: "Pending", CONFIRMED: "Confirmed", REJECTED: "Rejected",
    PREPARING: "Preparing", READY: "Ready", SERVED: "Served",
    COMPLETED: "Completed", CANCELLED: "Cancelled",
  };
  return translate(lang, names[status] ?? status);
}
