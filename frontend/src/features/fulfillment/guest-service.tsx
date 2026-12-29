"use client";

import { toast } from "sonner";

import { translate } from "@/features/preferences/locale";
import axios from "axios";
import Link from "next/link";
import { BellRing, Droplets, Layers2, ReceiptText, Snowflake, Utensils } from "lucide-react";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/api-error";
import { guestHref, guestRoutes, type GuestLocale } from "@/features/ordering/routes";
import { useGuestData } from "@/features/ordering/use-guest-data";
import { serviceLabels, type RequestEntry } from "./types";

const requestOptions = [
  { kind: "CALL_WAITER", icon: BellRing },
  { kind: "WATER", icon: Droplets },
  { kind: "ICE", icon: Snowflake },
  { kind: "TISSUE", icon: Layers2 },
  { kind: "UTENSILS", icon: Utensils },
];

export function GuestService({ initial, lang, compact = false }: { initial: RequestEntry[]; lang: GuestLocale; compact?: boolean }) {
  const api = "/api/guest/service-requests";
  const { data, replace } = useGuestData(api, initial);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null);
  const label = (kind: string) => translate(lang, serviceLabels[kind] ?? kind);
  const statuses: Record<string, string> = {
    PENDING: "Waiting", ACKNOWLEDGED: "Accepted", COMPLETED: "Completed", CANCELLED: "Cancelled",
  };

  async function send(kind: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const result = await axios.post<{ alreadyRequested: boolean }>(api, { kind, note: kind === "OTHER" ? note : null });
      setNote("");
      if (result.data.alreadyRequested) toast.info(translate(lang, "This was already requested for the table."));
      else toast.success(translate(lang, "Request sent."));
      replace((await axios.get<RequestEntry[]>(api)).data);
    } catch (error) { setFeedback({ error: true, text: getApiErrorMessage(error, translate(lang, "Unable to send this request.")) }); }
    finally { setBusy(false); }
  }

  return <section>
    {!compact && <h1 className="mb-4 text-2xl font-semibold">{translate(lang, "Table service")}</h1>}
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {requestOptions.filter(({ kind }) => !compact || ["CALL_WAITER", "WATER", "UTENSILS"].includes(kind)).map(({ kind, icon: Icon }) => <Button key={kind} type="button"
        className="h-auto min-h-22 flex-col gap-2 whitespace-normal rounded-2xl p-3 text-center" variant="outline"
        disabled={busy || data.some(request => request.kind === kind && ["PENDING", "ACKNOWLEDGED"].includes(request.status))} onClick={() => void send(kind)}>
        <Icon className="size-5 text-accent-foreground" aria-hidden="true" />{label(kind)}
      </Button>)}
      {!compact && <Button asChild variant="outline" className="h-auto min-h-22 whitespace-normal rounded-2xl p-3 text-center">
        <Link href={guestHref(guestRoutes.bill, lang)} className="flex flex-col gap-2">
          <ReceiptText className="size-5 text-accent-foreground" aria-hidden="true" />{label("BILL")}
        </Link>
      </Button>}
    </div>
    {!compact && <form className="my-5 grid gap-3 rounded-3xl border bg-card p-4 sm:p-5"
      onSubmit={(event) => { event.preventDefault(); void send("OTHER"); }}>
      <label className="grid gap-1 text-sm font-medium">{label("OTHER")}
        <textarea className="min-h-20 rounded-xl border border-input bg-background p-3 text-base" value={note} onChange={(event) => setNote(event.target.value)}
          maxLength={200} required />
      </label>
      <Button disabled={busy || !note.trim()} type="submit" className="min-h-11 justify-self-start rounded-xl">{translate(lang, "Send request")}</Button>
    </form>}
    {feedback && <Alert variant="destructive" role="alert">{feedback.text}</Alert>}
    <ul className="mt-5 divide-y rounded-2xl bg-card empty:hidden">
      {data.map((request) => <li key={request.id} className="flex justify-between gap-2 p-3 text-sm">
        <span>{label(request.kind)}{request.note && ` · ${request.note}`}</span><span>{translate(lang, statuses[request.status] ?? request.status)}</span>
      </li>)}
    </ul>
  </section>;
}
