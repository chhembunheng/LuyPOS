"use client";

import axios from "axios";
import Link from "next/link";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/api-error";
import { guestHref, guestRoutes, type GuestLocale } from "@/features/ordering/routes";
import { useGuestData } from "@/features/ordering/use-guest-data";
import { serviceLabels, serviceLabelsKh, type RequestEntry } from "./types";

export function GuestService({ initial, lang }: { initial: RequestEntry[]; lang: GuestLocale }) {
  const api = "/api/guest/service-requests";
  const { data, replace } = useGuestData(api, initial);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null);
  const khmer = lang === "km";
  const labels = khmer ? serviceLabelsKh : serviceLabels;
  const statuses: Record<string, string> = khmer ?
    { PENDING: "កំពុងរង់ចាំ", ACKNOWLEDGED: "បានទទួល", COMPLETED: "បានបញ្ចប់", CANCELLED: "បានលុបចោល" } :
    { PENDING: "Waiting", ACKNOWLEDGED: "Accepted", COMPLETED: "Completed", CANCELLED: "Cancelled" };

  async function send(kind: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const result = await axios.post<{ alreadyRequested: boolean }>(api, { kind, note: kind === "OTHER" ? note : null });
      setNote("");
      setFeedback({ error: false, text: result.data.alreadyRequested
        ? (khmer ? "បានស្នើសុំរួចហើយ។" : "This was already requested for the table.")
        : (khmer ? "បានផ្ញើសំណើ។" : "Request sent.") });
      replace((await axios.get<RequestEntry[]>(api)).data);
    } catch (error) { setFeedback({ error: true, text: getApiErrorMessage(error, "Unable to send this request.") }); }
    finally { setBusy(false); }
  }

  return <section>
    <h1 className="mb-5 text-3xl font-semibold">{khmer ? "សេវាកម្មតុ" : "Table service"}</h1>
    <div className="grid grid-cols-2 gap-3">
      {["CALL_WAITER", "WATER", "ICE", "TISSUE", "UTENSILS"].map((kind) => <Button key={kind} type="button"
        className="min-h-12 whitespace-normal" variant="outline" disabled={busy} onClick={() => void send(kind)}>{labels[kind]}</Button>)}
      <Button asChild variant="outline" className="min-h-12"><Link href={guestHref(guestRoutes.bill, lang)}>{labels.BILL}</Link></Button>
    </div>
    <form className="my-4 grid gap-2" onSubmit={(event) => { event.preventDefault(); void send("OTHER"); }}>
      <label className="grid gap-1 text-sm font-medium">{labels.OTHER}
        <textarea className="rounded-md border border-slate-300 bg-white p-2" value={note} onChange={(event) => setNote(event.target.value)}
          maxLength={200} required />
      </label>
      <Button disabled={busy || !note.trim()} type="submit" className="justify-self-start">{khmer ? "ផ្ញើសំណើ" : "Send request"}</Button>
    </form>
    {feedback && <Alert variant={feedback.error ? "destructive" : "success"} role={feedback.error ? "alert" : "status"}>{feedback.text}</Alert>}
    <ul className="mt-5 divide-y rounded-lg bg-white">
      {data.map((request) => <li key={request.id} className="flex justify-between gap-2 p-3 text-sm">
        <span>{labels[request.kind]}{request.note && ` · ${request.note}`}</span><span>{statuses[request.status]}</span>
      </li>)}
    </ul>
  </section>;
}
