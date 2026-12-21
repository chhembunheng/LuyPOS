import { isLocale, translate } from "@/features/preferences/locale";
import { PreferencesMenu } from "@/features/preferences/preferences-menu";
import { GuestStatus } from "@/features/dining/guest-status";
import { guestApi } from "@/features/dining/server";
import type { GuestSession } from "@/features/dining/types";

export default async function GuestSessionPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const { lang } = await searchParams;
  const locale = isLocale(lang) ? lang : "en";
  const result = await guestApi("session", {}, true);
  if (!result.ok && result.status !== 401) throw new Error("The table session could not be loaded.");
  const session: GuestSession | null = result.ok ? await result.json() : null;
  return <main lang={locale} className="grid min-h-dvh place-items-center p-5">
    <section className="w-full max-w-md rounded-xl border border-input/50 bg-card p-6 sm:p-8">
      <div className="mb-4 flex justify-end"><PreferencesMenu guestLocale={locale} /></div>
      {session ? <GuestStatus initial={session} locale={locale} /> : <>
        <h1 className="text-3xl font-semibold">{translate(locale, "No active table session")}</h1>
        <p className="mt-3 text-sm text-muted-foreground">{translate(locale, "Scan your table’s QR code and enter the PIN from your server.")}</p>
      </>}
    </section>
  </main>;
}
