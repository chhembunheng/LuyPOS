import { cookies } from "next/headers";
import { GuestEntry } from "@/features/ordering/guest-ui";
import { isLocale, localeCookie, translate } from "@/features/preferences/locale";

export default async function TableQrNotFound() {
  const preference = (await cookies()).get(localeCookie)?.value;
  const locale = isLocale(preference) ? preference : "en";
  return <GuestEntry lang={locale}>
    <h1 className="guest-title text-4xl font-semibold">{translate(locale, "Table QR code unavailable")}</h1>
    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
      {translate(locale, "Scan the QR code currently displayed at your table or ask your server for help.")}
    </p>
  </GuestEntry>;
}
