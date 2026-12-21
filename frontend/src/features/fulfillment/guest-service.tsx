"use client";

import { translate } from "@/features/preferences/locale";
import axios from "axios";
import Link from "next/link";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/api-error";
import { guestHref, guestRoutes, type GuestLocale } from "@/features/ordering/routes";
import { useGuestData } from "@/features/ordering/use-guest-data";
import { serviceLabels, type RequestEntry } from "./types";

export function GuestService({ initial, lang }: { initial: RequestEntry[]; lang: GuestLocale }) {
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
      setFeedback({ error: false, text: result.data.alreadyRequested
        ? (translate(lang, "This was already requested for the table."))
        : (translate(lang, "Request sent.")) });
      replace((await axios.get<RequestEntry[]>(api)).data);
    } catch (error) { setFeedback({ error: true, text: getApiErrorMessage(error, translate(lang, "Unable to send this request.")) }); }
    finally { setBusy(false); }
  }

  return <section>
    <h1 className="mb-5 text-3xl font-semibold">{translate(lang, "Table service")}</h1>
    <div className="grid grid-cols-2 gap-3">
      {["CALL_WAITER", "WATER", "ICE", "TISSUE", "UTENSILS"].map((kind) => <Button key={kind} type="button"
        className="min-h-12 whitespace-normal" variant="outline" disabled={busy} onClick={() => void send(kind)}>{label(kind)}</Button>)}
      <Button asChild variant="outline" className="min-h-12"><Link href={guestHref(guestRoutes.bill, lang)}>{label("BILL")}</Link></Button>
    </div>
    <form className="my-4 grid gap-2" onSubmit={(event) => { event.preventDefault(); void send("OTHER"); }}>
      <label className="grid gap-1 text-sm font-medium">{label("OTHER")}
        <textarea className="rounded-md border border-input bg-card p-2" value={note} onChange={(event) => setNote(event.target.value)}
          maxLength={200} required />
      </label>
      <Button disabled={busy || !note.trim()} type="submit" className="justify-self-start">{translate(lang, "Send request")}</Button>
    </form>
    {feedback && <Alert variant={feedback.error ? "destructive" : "success"} role={feedback.error ? "alert" : "status"}>{feedback.text}</Alert>}
    <ul className="mt-5 divide-y rounded-lg bg-card">
      {data.map((request) => <li key={request.id} className="flex justify-between gap-2 p-3 text-sm">
        <span>{label(request.kind)}{request.note && ` · ${request.note}`}</span><span>{translate(lang, statuses[request.status] ?? request.status)}</span>
      </li>)}
    </ul>
  </section>;
}
