import { GuestStatus } from "@/features/dining/guest-status";
import { guestApi } from "@/features/dining/server";
import type { GuestSession } from "@/features/dining/types";

export default async function GuestSessionPage() {
  const result = await guestApi("session", {}, true);
  if (!result.ok && result.status !== 401) throw new Error("The table session could not be loaded.");
  const session: GuestSession | null = result.ok ? await result.json() : null;
  return <main className="grid min-h-dvh place-items-center p-5">
    <section className="w-full max-w-md rounded-xl border border-[#B8C1CF]/50 bg-white p-6 sm:p-8">
      {session ? <GuestStatus initial={session} /> : <>
        <h1 className="text-3xl font-semibold">No active table session</h1>
        <p className="mt-3 text-sm text-slate-600">Scan your table’s QR code and enter the PIN from your server.</p>
      </>}
    </section>
  </main>;
}
