"use client";

import { translate } from "@/features/preferences/locale";
import axios from "axios";
import { toast } from "sonner";
import { ReceiptText } from "lucide-react";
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
      toast.success(translate(lang, "Bill requested. Your server can see the request."));
    } catch (failure) {
      setError(getApiErrorMessage(failure, "Unable to request the bill."));
    } finally {
      setBusy(false);
    }
  }

  return <section>
    <h1 className="guest-title text-4xl font-semibold sm:text-5xl">{translate(lang, "Table bill")}</h1>
    <div className="mt-5 overflow-hidden rounded-3xl border bg-card">
      <div className="flex items-center gap-3 border-b bg-accent px-5 py-4 text-accent-foreground">
        <ReceiptText className="size-5 shrink-0" aria-hidden="true" />
        <h2 className="text-sm font-semibold">{translate(lang, "Shared total for this table")}</h2>
      </div>
      <div className="p-5">
        <Totals amounts={bill.amounts} currency={bill.currency} lang={lang} />
        {bill.balance != null && <dl className="mt-3 grid grid-cols-[1fr_auto] gap-2 border-t pt-3 text-sm">
          {!!bill.discount && <><dt>{translate(lang, "Discount")}</dt><dd>{money(bill.discount, bill.currency)}</dd></>}
          <dt>{translate(lang, "Paid")}</dt><dd>{money(bill.paid ?? 0, bill.currency)}</dd>
          <dt className="font-semibold">{translate(lang, "Balance due")}</dt><dd>{money(bill.balance, bill.currency)}</dd>
        </dl>}
      </div>
    </div>
    {error && <Alert className="mt-4" variant="destructive" role="alert">{error}</Alert>}
    {(requested || bill.status === "BILL_REQUESTED") ?
      <p className="mt-4 rounded-2xl bg-accent p-4 text-sm font-semibold text-accent-foreground" role="status">{translate(lang, "Bill requested. Your server can see the request.")}</p> :
      <Button className="mt-4 min-h-12 w-full rounded-xl sm:w-auto" type="button" disabled={busy || bill.orderCount === 0}
        onClick={() => void requestBill()}>{translate(lang, "Request bill")}</Button>}
  </section>;
}
