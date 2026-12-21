"use client";

import axios from "axios";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/api-error";
import { Totals } from "./guest-ui";
import type { SharedBill } from "./types";
import type { GuestLocale } from "./routes";
import { useGuestData } from "./use-guest-data";

export function BillScreen({ initial, lang }: { initial: SharedBill; lang: GuestLocale }) {
  const { data: bill, replace } = useGuestData("/api/guest/bill", initial);
  const [requested, setRequested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const khmer = lang === "km";

  async function requestBill() {
    if (!window.confirm(khmer ? "ស្នើសុំវិក្កយបត្រសម្រាប់តុនេះ?" : "Request the bill and stop new orders for this table?")) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await axios.post<SharedBill>("/api/guest/bill/request");
      replace(data);
      setRequested(true);
    } catch (failure) {
      setError(getApiErrorMessage(failure, "Unable to request the bill."));
    } finally {
      setBusy(false);
    }
  }

  return <section>
    <h1 className="text-3xl font-semibold">{khmer ? "វិក្កយបត្រតុ" : "Table bill"}</h1>
    <p className="my-4 text-sm text-slate-600">{khmer ? "ការកុម្ម៉ង់សរុបរបស់តុ" : "Shared total for this table"} · {bill.orderCount}</p>
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <Totals amounts={bill.amounts} currency={bill.currency} lang={lang} />
    </div>
    {error && <Alert className="mt-4" variant="destructive" role="alert">{error}</Alert>}
    {(requested || bill.status === "BILL_REQUESTED") ?
      <p className="mt-4 text-sm font-medium" role="status">{khmer ? "បានស្នើសុំវិក្កយបត្រ។" : "Bill requested. Your server can see the request."}</p> :
      <Button className="mt-4" type="button" disabled={busy || bill.orderCount === 0}
        onClick={() => void requestBill()}>{khmer ? "ស្នើសុំវិក្កយបត្រ" : "Request bill"}</Button>}
  </section>;
}
