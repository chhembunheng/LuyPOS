import Image from "next/image";
import Link from "next/link";
import { ChevronRight, MapPin, UtensilsCrossed } from "lucide-react";
import type { ReactNode } from "react";
import { isLocale, languageNames, translate, type Locale } from "@/features/preferences/locale";
import { PreferencesMenu } from "@/features/preferences/preferences-menu";
import { guestSessionPage } from "@/features/dining/routes";
import { GuestNav } from "./guest-nav";
import { guestHref, guestRoutes, type GuestLocale } from "./routes";
import type { Amounts, MenuContext, OrderingContext } from "./types";
import "./guest.css";

export function GuestFrame({ context, lang, page, active = page, query, children }: {
  context: MenuContext | OrderingContext; lang: GuestLocale; page: string; active?: string;
  query?: URLSearchParams; children: ReactNode;
}) {
  const joined = "cartKey" in context;
  const tableQr = "tableQr" in context ? context.tableQr : undefined;
  const restaurant = localized(lang, context.restaurantNameEn, context.restaurantNameKh);
  const table = translate(lang, "Table {name}", { name: context.tableNumber });
  const tableLabel = <><MapPin className="size-3.5 shrink-0" aria-hidden="true" /> {table}</>;
  const tableClass = "inline-flex max-w-full items-center gap-1 rounded-full bg-accent px-2 py-1 text-xs font-semibold text-accent-foreground [overflow-wrap:anywhere]";

  return <main lang={lang} className={`guest-surface min-h-dvh bg-background text-foreground ${joined ? "pb-44" : "pb-12"}`}>
    <header className="border-b bg-card">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5 sm:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-2xl bg-accent text-accent-foreground sm:size-12">
            {context.logoUrl ? <Image width={48} height={48} alt="" src={context.logoUrl} unoptimized
              referrerPolicy="no-referrer" className="size-full object-contain" />
              : <UtensilsCrossed className="size-5" aria-hidden="true" />}
          </div>
          <div className="min-w-0">
            <p className="text-base font-bold leading-tight [overflow-wrap:anywhere] sm:text-lg">{restaurant}</p>
            {joined && !tableQr ? <Link className={`mt-1 ${tableClass} hover:underline`} href={guestHref(guestSessionPage, lang)}>
              {tableLabel}<ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
            </Link> : <span className={`mt-1 ${tableClass}`}>{tableLabel}</span>}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <GuestLanguages languages={context.enabledLanguages} locale={lang} href={language => guestHref(page, language, query)} />
          <PreferencesMenu guestLocale={lang} />
        </div>
      </div>
    </header>
    <div className={`mx-auto w-full px-4 pt-5 sm:px-8 sm:pt-8 ${active === guestRoutes.menu ? "max-w-6xl" : "max-w-3xl"}`}>{children}</div>
    {joined && <GuestNav cartKey={context.cartKey} lang={lang} active={active} tableQr={tableQr} currency={context.currency} />}
  </main>;
}

export const restaurantCover = "/images/restaurant-sign-in.webp";

export function GuestEntry({ lang, children }: { lang: Locale; children: ReactNode }) {
  return <main lang={lang} className="guest-surface grid min-h-dvh place-items-center bg-background px-4 py-10 text-foreground">
    <div className="grid w-full max-w-3xl overflow-hidden rounded-[1.75rem] border bg-card shadow-sm sm:grid-cols-[2fr_3fr]">
      <div className="relative min-h-32 bg-[var(--guest-hero)] sm:min-h-96">
        <Image src={restaurantCover} alt="" fill unoptimized sizes="(min-width: 640px) 310px, 100vw"
          className="object-cover object-[50%_36%]" />
      </div>
      <div className="min-w-0 p-6 sm:self-center sm:p-8">{children}</div>
    </div>
  </main>;
}

export function GuestLanguages({ languages, locale, href }: {
  languages: readonly string[];
  locale: Locale;
  href: (language: Locale) => string;
}) {
  const allowed = languages.filter(isLocale);
  if (allowed.length < 2) return null;

  const shortLabels: Record<Locale, string> = { en: "EN", km: languageNames.km, zh: languageNames.zh };
  return <nav className="flex items-center rounded-full border bg-background p-0.5 text-xs" aria-label={translate(locale, "Language")}>
    {allowed.map(language => <Link key={language} href={href(language)} lang={language} aria-label={languageNames[language]}
      aria-current={language === locale ? "page" : undefined}
      className={`grid min-h-9 place-items-center rounded-full px-2 font-semibold sm:px-3 ${language === locale ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted"}`}>
      {shortLabels[language]}
    </Link>)}
  </nav>;
}

const bundledProductPhotoPath = "/images/products/";

export function ProductPhotoCredits({ images, lang }: { images: readonly (string | null)[]; lang: GuestLocale }) {
  if (!images.some(image => image?.startsWith(bundledProductPhotoPath))) return null;

  return <p className="mt-2 text-right text-xs text-muted-foreground">
    <a className="underline underline-offset-4" href={`${bundledProductPhotoPath}credits.html`}>
      {translate(lang, "Photo credits")}
    </a>
  </p>;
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
