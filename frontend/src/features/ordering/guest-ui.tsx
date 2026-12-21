import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { guestSessionPage } from "@/features/dining/routes";
import { GuestNav } from "./guest-nav";
import { guestHref, type GuestLocale } from "./routes";
import type { Amounts, OrderingContext } from "./types";

export function GuestFrame({ context, lang, page, active = page, children }: {
  context: OrderingContext; lang: GuestLocale; page: string; active?: string; children: ReactNode;
}) {
  return <main lang={lang} className="min-h-dvh bg-[#f6f5ee] pb-28 text-[#182748]">
    <header className="border-b border-[#B8C1CF]/60 bg-white">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-4">
        <div className="flex items-center gap-3">
          {context.logoUrl && <Image width={44} height={44} alt="" src={context.logoUrl} unoptimized
            referrerPolicy="no-referrer" className="size-11 rounded-md object-contain" />}
          <div>
            <p className="font-semibold">{lang === "km" ? context.restaurantNameKh : context.restaurantNameEn}</p>
            <Link className="text-sm text-slate-600 underline" href={guestSessionPage}>{lang === "km" ? "តុ" : "Table"} {context.tableNumber}</Link>
          </div>
        </div>
        {context.enabledLanguages.length > 1 && <nav className="flex gap-3 text-sm" aria-label="Language">
          {context.enabledLanguages.includes("en") && <Link href={guestHref(page, "en")} aria-current={lang === "en" ? "page" : undefined}
            className={lang === "en" ? "font-semibold" : "underline"}>English</Link>}
          {context.enabledLanguages.includes("km") && <Link href={guestHref(page, "km")} lang="km" aria-current={lang === "km" ? "page" : undefined}
            className={lang === "km" ? "font-semibold" : "underline"}>ខ្មែរ</Link>}
        </nav>}
      </div>
    </header>
    <div className="mx-auto max-w-3xl px-4 pt-6">{children}</div>
    <GuestNav cartKey={context.cartKey} lang={lang} active={active} />
  </main>;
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
      [lang === "km" ? "តម្លៃសរុបរង" : "Subtotal", amounts.subtotal],
      [lang === "km" ? "ពន្ធ" : "Tax", amounts.tax],
      [lang === "km" ? "ថ្លៃសេវា" : "Service charge", amounts.serviceCharge],
      [lang === "km" ? "សរុប" : "Total", amounts.total],
    ].map(([label, amount], index) => <div key={label} className={`flex justify-between gap-2 ${index === 3 ? "border-t pt-2 text-base font-semibold" : ""}`}>
      <dt>{label}</dt><dd>{formatMoney(Number(amount), currency, lang)}</dd>
    </div>)}
  </dl>;
}

export function orderStatus(status: string, lang: GuestLocale) {
  const names: Record<string, [string, string]> = {
    PENDING: ["Pending", "កំពុងរង់ចាំ"], CONFIRMED: ["Confirmed", "បានបញ្ជាក់"], REJECTED: ["Rejected", "បានបដិសេធ"],
    PREPARING: ["Preparing", "កំពុងរៀបចំ"], READY: ["Ready", "រួចរាល់"], SERVED: ["Served", "បានបម្រើ"],
    COMPLETED: ["Completed", "បានបញ្ចប់"], CANCELLED: ["Cancelled", "បានលុបចោល"],
  };
  return names[status]?.[lang === "km" ? 1 : 0] ?? status;
}
