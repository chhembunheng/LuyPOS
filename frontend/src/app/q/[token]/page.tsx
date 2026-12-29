import { notFound, redirect } from "next/navigation";
import { qrTokenPattern } from "@/features/dining/routes";
import { isLocale } from "@/features/preferences/locale";
import { guestRoutes } from "@/features/ordering/routes";
import { readPublicContext } from "@/features/ordering/server";

export default async function QrPage({ params, searchParams }: {
  params: Promise<{ token: string }>; searchParams: Promise<{ lang?: string }>;
}) {
  const { token } = await params;
  if (!qrTokenPattern.test(token)) notFound();
  const { lang } = await searchParams;
  const query = new URLSearchParams({ tableQr: token });
  const context = await readPublicContext(token);
  if (context.cartKey !== "00000000-0000-0000-0000-000000000000") query.delete("tableQr");
  if (isLocale(lang)) query.set("lang", lang);
  redirect(`${guestRoutes.menu}?${query}`);
}
