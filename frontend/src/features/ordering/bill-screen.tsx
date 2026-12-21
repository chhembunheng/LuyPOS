"use client";

import { translate } from "@/features/preferences/locale";
import axios from "axios";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/api-error";
import { money } from "@/features/billing/display";
import { Totals } from "./guest-ui";
import type { SharedBill } from "./types";
import type { GuestLocale } from "./routes";
import { useGuestData } from "./use-guest-data";

export function BillScreen({ initial, lang }: { initial: SharedBill; lang: GuestLocale }) {
  const { data: bill, replace } = useGuestData("/api/guest/bill", initial);
  const [requested, setRequested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function requestBill() {
    if (!window.confirm(translate(lang, "Request the bill and stop new orders for this table?"))) return;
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
    <h1 className="text-3xl font-semibold">{translate(lang, "Table bill")}</h1>
    <p className="my-4 text-sm text-muted-foreground">{translate(lang, "Shared total for this table")} · {bill.orderCount}</p>
    <div className="rounded-lg border border-border bg-card p-5">
      <Totals amounts={bill.amounts} currency={bill.currency} lang={lang} />
      {bill.balance != null && <dl className="mt-3 grid grid-cols-[1fr_auto] gap-2 border-t pt-3 text-sm">
        {!!bill.discount && <><dt>{translate(lang, "Discount")}</dt><dd>{money(bill.discount, bill.currency)}</dd></>}
        <dt>{translate(lang, "Paid")}</dt><dd>{money(bill.paid ?? 0, bill.currency)}</dd>
        <dt className="font-semibold">{translate(lang, "Balance due")}</dt><dd>{money(bill.balance, bill.currency)}</dd>
      </dl>}
    </div>
    {error && <Alert className="mt-4" variant="destructive" role="alert">{error}</Alert>}
    {(requested || bill.status === "BILL_REQUESTED") ?
      <p className="mt-4 text-sm font-medium" role="status">{translate(lang, "Bill requested. Your server can see the request.")}</p> :
      <Button className="mt-4" type="button" disabled={busy || bill.orderCount === 0}
        onClick={() => void requestBill()}>{translate(lang, "Request bill")}</Button>}
  </section>;
}
