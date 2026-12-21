import Link from "next/link";
import { notFound } from "next/navigation";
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
  const khmer = lang === "km" || (lang !== "en" && details.defaultLanguage === "km");

  return <main lang={khmer ? "km" : "en"} className="grid min-h-dvh place-items-center px-4 py-8">
    <section className="w-full max-w-md rounded-xl border border-[#B8C1CF]/50 bg-white p-6 shadow-sm sm:p-8">
      <nav className="mb-5 flex justify-end gap-3 text-sm" aria-label="Language">
        <Link href={`/q/${token}?lang=en`} aria-current={!khmer ? "page" : undefined} className={!khmer ? "font-semibold" : "underline"}>English</Link>
        <Link href={`/q/${token}?lang=km`} lang="km" aria-current={khmer ? "page" : undefined} className={khmer ? "font-semibold" : "underline"}>ខ្មែរ</Link>
      </nav>
      <p className="text-sm font-medium text-slate-600">{khmer ? details.restaurantNameKh : details.restaurantNameEn}</p>
      <h1 className="mt-1 text-3xl font-semibold">{khmer ? "តុ" : "Table"} {details.tableNumber}</h1>
      <p className="mt-2 text-sm text-slate-600">{details.displayName} · {khmer ? details.areaNameKh ?? details.areaName : details.areaName}</p>
      {details.canJoin ? <GuestJoin token={token} khmer={khmer} />
        : <p className="mt-6 rounded-md bg-slate-50 p-3 text-sm">{khmer
          ? "សូមស្នើសុំបុគ្គលិកឱ្យបើកតុ ឬផ្ដល់លេខកូដ PIN ថ្មី។"
          : "Ask your server to open the table or issue a fresh PIN."}</p>}
      <Link className="mt-5 inline-block text-sm underline" href={guestSessionPage}>{khmer ? "មើលវគ្គតុរបស់អ្នក" : "View my table session"}</Link>
    </section>
  </main>;
}
