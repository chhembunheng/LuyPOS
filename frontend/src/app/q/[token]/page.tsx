import Link from "next/link";
import { notFound } from "next/navigation";
import { chooseLocale, translate } from "@/features/preferences/locale";
import { PreferencesMenu } from "@/features/preferences/preferences-menu";
import { GuestLanguages } from "@/features/ordering/guest-ui";
import { guestHref } from "@/features/ordering/routes";
import { GuestJoin } from "@/features/dining/guest-join";
import { guestSessionPage, qrTokenPattern } from "@/features/dining/routes";
import { guestApi } from "@/features/dining/server";
import type { GuestLanding } from "@/features/dining/types";

export default async function QrPage({ params, searchParams }: {
  params: Promise<{ token: string }>; searchParams: Promise<{ lang?: string }>;
}) {
  const { token } = await params;
  if (!qrTokenPattern.test(token)) notFound();
  const result = await guestApi(`tables/${token}`);
  if (result.status === 404) notFound();
  if (!result.ok) throw new Error("The table could not be loaded.");
  const details: GuestLanding = await result.json();
  const { lang } = await searchParams;
  const languages = details.enabledLanguages ?? ["en", "km"];
  const locale = chooseLocale(lang, details.defaultLanguage, languages);
  const t = (message: string) => translate(locale, message);

  return <main lang={locale} className="grid min-h-dvh place-items-center px-4 py-8">
    <section className="w-full max-w-md rounded-xl border border-input/50 bg-card p-6 shadow-sm sm:p-8">
      <div className="mb-5 flex items-center justify-between gap-3">
        <GuestLanguages languages={languages} locale={locale} href={language => guestHref(`/q/${token}`, language)} />
        <PreferencesMenu guestLocale={locale} />
      </div>
      <p className="text-sm font-medium text-muted-foreground">{locale === "km" ? details.restaurantNameKh : details.restaurantNameEn}</p>
      <h1 className="mt-1 text-3xl font-semibold">{t("Table")} {details.tableNumber}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{details.displayName} · {locale === "km" ? details.areaNameKh ?? details.areaName : details.areaName}</p>
      {details.canJoin ? <GuestJoin token={token} locale={locale} />
        : <p className="mt-6 rounded-md bg-muted p-3 text-sm">{t("Ask your server to open the table or issue a fresh PIN.")}</p>}
      <Link className="mt-5 inline-block text-sm underline" href={guestHref(guestSessionPage, locale)}>{t("View my table session")}</Link>
    </section>
  </main>;
}
