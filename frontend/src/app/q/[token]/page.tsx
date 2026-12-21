import { notFound, redirect } from "next/navigation";
import { qrTokenPattern } from "@/features/dining/routes";
import { isLocale } from "@/features/preferences/locale";
import { guestRoutes } from "@/features/ordering/routes";

export default async function QrPage({ params, searchParams }: {
  params: Promise<{ token: string }>; searchParams: Promise<{ lang?: string }>;
}) {
  const { token } = await params;
  if (!qrTokenPattern.test(token)) notFound();
  const { lang } = await searchParams;
  const query = new URLSearchParams({ tableQr: token });
  if (isLocale(lang)) query.set("lang", lang);
  redirect(`${guestRoutes.menu}?${query}`);
}
