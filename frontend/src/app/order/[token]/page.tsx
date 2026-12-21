import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { GuestJoin } from "@/features/dining/guest-join";
import { GuestEntry } from "@/features/ordering/guest-ui";
import { qrTokenPattern } from "@/features/dining/routes";
import { isLocale, localeCookie } from "@/features/preferences/locale";

export const metadata: Metadata = {
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default async function OrderingQrPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!qrTokenPattern.test(token)) notFound();
  const preference = (await cookies()).get(localeCookie)?.value;
  const locale = isLocale(preference) ? preference : undefined;

  return <GuestEntry lang={locale ?? "en"}>
    <GuestJoin key={token} token={token} locale={locale} />
  </GuestEntry>;
}
