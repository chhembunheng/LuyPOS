"use client";

import { translate } from "@/features/preferences/locale";
import axios from "axios";
import { toast } from "sonner";
import { ReceiptText } from "lucide-react";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/api-error";
import { money } from "@/features/billing/display";
import type { SharedBill } from "./types";
import { guestHref, guestRoutes, type GuestLocale } from "./routes";
import { useGuestData } from "./use-guest-data";

export function BillScreen({ initial, lang }: { initial: SharedBill; lang: GuestLocale }) {
  const { data: bill, replace } = useGuestData("/api/guest/bill", initial);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function changeBill(cancel: boolean) {
    setBusy(true);
    setError("");
    try {
      const { data } = await axios.post<SharedBill>(cancel ? "/api/guest/bill/cancel" : "/api/guest/bill/request");
      replace(data);
      router.refresh();
      toast.success(translate(lang, cancel ? "Bill request cancelled." : "Bill requested. Your server can see the request."));
    } catch (failure) {
      setError(getApiErrorMessage(failure, "Unable to request the bill."));
    } finally {
      setBusy(false);
    }
  }

  return <section id="table-bill" className="scroll-mt-4">
    <h2 className="text-lg font-semibold">{translate(lang, "Table bill")}</h2>
    <div className="mt-3 overflow-hidden rounded-2xl border bg-card">
      <div className="flex items-center gap-3 border-b bg-accent px-5 py-4 text-accent-foreground">
        <ReceiptText className="size-5 shrink-0" aria-hidden="true" />
        <h2 className="text-sm font-semibold">{translate(lang, "Shared total for this table")}</h2>
      </div>
      <div className="p-5">
        <dl className="grid grid-cols-[1fr_auto] gap-2 text-sm tabular-nums">
          <dt>{translate(lang, "Subtotal")}</dt><dd>{money(bill.amounts.subtotal, bill.currency)}</dd>
          {!!bill.discount && <><dt>{translate(lang, "Discount")}</dt><dd>−{money(bill.discount, bill.currency)}</dd></>}
          <dt>{translate(lang, "Tax")}</dt><dd>{money(bill.amounts.tax, bill.currency)}</dd>
          <dt>{translate(lang, "Service charge")}</dt><dd>{money(bill.amounts.serviceCharge, bill.currency)}</dd>
          <dt className="border-t pt-2 font-semibold">{translate(lang, "Total")}</dt><dd className="border-t pt-2 font-semibold">{money(bill.amounts.total, bill.currency)}</dd>
          <dt>{translate(lang, "Paid")}</dt><dd>{money(bill.paid ?? 0, bill.currency)}</dd>
          <dt className="font-semibold">{translate(lang, "Balance due")}</dt><dd className="font-semibold">{money(bill.balance ?? bill.amounts.total, bill.currency)}</dd>
        </dl>
      </div>
    </div>
    {error && <Alert className="mt-4" variant="destructive" role="alert">{error}</Alert>}
    {bill.status === "BILL_REQUESTED" && <p className="mt-3 rounded-xl bg-accent p-3 text-sm font-semibold text-accent-foreground" role="status">{translate(lang, "Bill requested. Your server can see the request.")}</p>}
    <div className="mt-4 grid grid-cols-2 gap-2">
      <Button asChild variant="outline" className="min-h-12"><Link href={guestHref(guestRoutes.menu, lang)}>{translate(lang, "Order more")}</Link></Button>
      {bill.status === "BILL_REQUESTED" ? <Button type="button" variant="outline" disabled={busy || bill.balance != null} className="min-h-12 whitespace-normal"
        onClick={() => void changeBill(true)}>{translate(lang, "Cancel bill request")}</Button> :
        <Button className="min-h-12" type="button" disabled={busy || bill.orderCount === 0}
          onClick={() => void changeBill(false)}>{translate(lang, "Request bill")}</Button>}
    </div>
  </section>;
}
