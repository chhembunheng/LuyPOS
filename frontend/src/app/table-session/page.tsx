import { isLocale, translate } from "@/features/preferences/locale";
import { PreferencesMenu } from "@/features/preferences/preferences-menu";
import { GuestStatus } from "@/features/dining/guest-status";
import { GuestEntry } from "@/features/ordering/guest-ui";
import { guestApi } from "@/features/dining/server";
import type { GuestSession } from "@/features/dining/types";

export default async function GuestSessionPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const { lang } = await searchParams;
  const locale = isLocale(lang) ? lang : "en";
  const result = await guestApi("session", {}, true);
  if (!result.ok && result.status !== 401) throw new Error("The table session could not be loaded.");
  const session: GuestSession | null = result.ok ? await result.json() : null;
  return <GuestEntry lang={locale}>
    <div className="mb-4 flex justify-end"><PreferencesMenu guestLocale={locale} /></div>
    {session ? <GuestStatus initial={session} locale={locale} /> : <>
      <h1 className="guest-title text-4xl font-semibold">{translate(locale, "No active table session")}</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{translate(locale, "Ask your server for this seating’s ordering QR.")}</p>
    </>}
  </GuestEntry>;
}
