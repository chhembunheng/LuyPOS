"use client";

import { toast } from "sonner";

import { Checkbox } from "@/components/ui/checkbox";
import { Message, useMessages } from "@/features/preferences/provider";
import axios from "axios";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { can, type EmployeeSession } from "@/features/identity/access";
import { getApiErrorMessage } from "@/lib/api-error";
import { recordNumber } from "@/lib/record-number";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";
import { money, orderNumber, readable, receiptDate, tenderNames } from "./display";
import { billingApi, invoiceRoute, receiptPage, restaurantApi } from "./routes";
import type { Invoice, Payment, PaymentResult, RefundResult } from "./types";
import { useFinancialCommand } from "./use-financial-command";
import { requiredTender } from "./payment-math";

const input = "min-h-11 w-full rounded-md border border-input bg-card px-3";
type RefundQuote = { amount: number; tenderAmount: number; tenderCurrency: string };
const electronic = (method: string) => method === "KHQR" || method === "BANK_TRANSFER";

export function InvoiceWorkspace({ initial, employee }: { initial: Invoice; employee: EmployeeSession }) {
  const t = useMessages();
  const [invoice, setInvoice] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [refunding, setRefunding] = useState<Payment | null>(null);
  const { pending, send } = useFinancialCommand(employee.id, invoice.id);
  const id = invoice.id;
  const refresh = useCallback(() => {
    void axios.get<Invoice>(restaurantApi(billingApi.invoice(id))).then(result => setInvoice(result.data))
      .catch(failure => setError(getApiErrorMessage(failure, "The invoice could not be refreshed.")));
  }, [id]);
  useWorkspaceUpdates("staff", refresh);
  useEffect(() => {
    const timer = window.setInterval(refresh, 15000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try { await action(); }
    catch (failure) { setError(getApiErrorMessage(failure, "The transaction could not be completed. Check its status before retrying.")); }
    finally { setBusy(false); }
  }

  function received(result: PaymentResult | RefundResult) {
    setInvoice(result.invoice);
    if ("payment" in result) {
      toast.success(result.payment.change > 0
        ? t("Payment recorded. Change due {amount}.", { amount: money(result.payment.change, result.payment.tenderCurrency) })
        : t("Payment recorded."), result.payment.change > 0 ? { duration: Infinity, closeButton: true } : undefined);
      if (result.invoice.checkedOutAt && !invoice.checkedOutAt)
        toast.success(t("Checkout complete."));
    } else {
      toast.success(t("Refund recorded."));
      setRefunding(null);
    }
  }

  const checkout = () => void run(async () => {
    if (!window.confirm(t("Close this table and end guest access?"))) return;
    const response = await axios.post<Invoice>(restaurantApi(billingApi.checkout(id)));
    setInvoice(response.data);
    toast.success(t("Checkout complete."));
  });

  return <section className="max-w-7xl space-y-4">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-3xl font-semibold">{invoice.number}</h1>
        <p className="text-muted-foreground"><Message text="Table" /> {invoice.tableNumber} · {readable(invoice.state)}{invoice.checkedOutAt && " · Checked out"}</p></div>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline"><Link href={invoiceRoute}><Message text="Invoices" /></Link></Button>
        <Button asChild variant="secondary"><Link href={receiptPage(id)} target="_blank" rel="noopener"><Message text="Print receipt" /></Link></Button>
        {!invoice.checkedOutAt && invoice.balance === 0 && can(employee, "table.close") &&
          <Button type="button" disabled={busy || !!pending} onClick={checkout}><Message text="Check out table" /></Button>}
      </div>
    </header>
    {error && <Alert role="alert" variant="destructive">{error}</Alert>}
    {pending && <Alert className="flex flex-wrap items-center justify-between gap-3" role="status">
      <span><Message text="A payment or refund may have been recorded. Recover its result before submitting another." /></span>
      <Button type="button" disabled={busy} onClick={() => void run(async () => received(await send(pending)))}><Message text="Retry last transaction" /></Button>
    </Alert>}
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-4">
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted"><tr>
              {["#", "Item", "Qty", "Unit price", "Total", "Balance"].map(label => <th scope="col" className="p-3" key={label}><Message text={label} /></th>)}
            </tr></thead>
            <tbody>{invoice.items.map((line, index) => <tr key={line.id} className="border-b last:border-0">
              <td className="w-14 p-3 tabular-nums">{recordNumber(index)}</td>
              <th scope="row" className="p-3 font-medium">{line.name}{line.variant && ` · ${line.variant}`}
                <small className="block text-muted-foreground">{orderNumber(line.orderId)}{line.modifiers.length > 0 && ` · ${line.modifiers.join(", ")}`}</small>
              </th><td className="p-3">{line.quantity}</td><td className="p-3">{money(line.unitPrice, invoice.currency)}</td>
              <td className="p-3">{money(line.total, invoice.currency)}</td><td className="p-3">{money(line.balance, invoice.currency)}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <section className="space-y-3">
          <h2 className="text-lg font-semibold"><Message text="Payment history" /></h2>
          {!invoice.payments.length && <p className="text-sm"><Message text="No payments recorded." /></p>}
          {invoice.payments.map(payment => <article key={payment.id} className="space-y-2 rounded-xl border bg-card p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><p className="font-semibold">{tenderNames[payment.method]} · {money(payment.amount, invoice.currency)}</p>
                <p className="text-sm text-muted-foreground">{payment.cashier} · {receiptDate(payment.createdAt, invoice.brand.timeZone)}
                  {payment.reference && ` · ${payment.reference}`}</p>
                <p className="text-sm"><Message text="Received" /> {money(payment.received, payment.tenderCurrency)}
                  {payment.change > 0 && ` · Change ${money(payment.change, payment.tenderCurrency)}`}</p></div>
              <div className="flex gap-2">
                <Button size="sm" asChild variant="outline"><Link href={receiptPage(id, payment.id)} target="_blank" rel="noopener"><Message text="Print payment" /></Link></Button>
                {can(employee, "payment.refund") && payment.status === "SUCCESS" && payment.refundable > 0 &&
                  <Button size="sm" type="button" variant="outline" disabled={busy || !!pending} onClick={() => setRefunding(payment)}><Message text="Refund" /></Button>}
              </div>
            </div>
            {payment.refunds.map(refund => <p className="border-t pt-2 text-sm" key={refund.id}>
              <Message text="Refund" /> {money(refund.amount, invoice.currency)} · {refund.cashier} · {receiptDate(refund.createdAt, invoice.brand.timeZone)} · {refund.reason}
              {refund.reference && ` · ${refund.reference}`}
            </p>)}
          </article>)}
        </section>
      </div>
      <aside className="space-y-4">
        <div className="rounded-xl border bg-card p-4">
          <dl className="grid grid-cols-[1fr_auto] gap-2 text-sm">
            <dt><Message text="Subtotal" /></dt><dd>{money(invoice.subtotal, invoice.currency)}</dd>
            {invoice.discount > 0 && <><dt><Message text="Discount" /></dt><dd>−{money(invoice.discount, invoice.currency)}</dd></>}
            <dt><Message text="Tax" /></dt><dd>{money(invoice.tax, invoice.currency)}</dd>
            <dt><Message text="Service charge" /></dt><dd>{money(invoice.serviceCharge, invoice.currency)}</dd>
            <dt className="font-semibold"><Message text="Invoice total" /></dt><dd className="font-semibold">{money(invoice.total, invoice.currency)}</dd>
            <dt><Message text="Net paid" /></dt><dd>{money(invoice.netPaid, invoice.currency)}</dd>
            {invoice.refunded > 0 && <><dt><Message text="Refunded" /></dt><dd>{money(invoice.refunded, invoice.currency)}</dd></>}
            <dt className="border-t pt-2 text-lg font-semibold"><Message text="Balance due" /></dt><dd className="border-t pt-2 text-lg font-semibold">{money(invoice.balance, invoice.currency)}</dd>
          </dl>
        </div>
        {!invoice.checkedOutAt && invoice.balance > 0 && can(employee, "payment.create") &&
          <PaymentForm key={invoice.payments.length} invoice={invoice} employee={employee} disabled={busy || !!pending}
            onPay={body => void run(async () => received(await send({ path: billingApi.payments(id), body })))} />}
        {refunding && <RefundForm key={refunding.id} invoice={invoice} payment={refunding} busy={busy || !!pending}
          onClose={() => setRefunding(null)}
          onRefund={body => void run(async () => received(await send({ path: billingApi.refund(id, refunding.id), body })))} />}
      </aside>
    </div>
  </section>;
}

function PaymentForm({ invoice, employee, disabled, onPay }: {
  invoice: Invoice; employee: EmployeeSession; disabled: boolean;
  onPay: (body: { requestKey: string } & Record<string, unknown>) => void;
}) {
  const t = useMessages();
  const methods = invoice.paymentMethods.filter(method => method !== "KHQR" || employee.permissions.includes("payment.khqr"));
  const [method, setMethod] = useState(methods[0] ?? "");
  const [partial, setPartial] = useState(false);
  const [amount, setAmount] = useState("");
  const [received, setReceived] = useState("");
  const [reference, setReference] = useState("");
  const [verified, setVerified] = useState(false);
  const cash = method === "CASH_USD" || method === "CASH_KHR";
  const tender = cash ? method.slice(5) : invoice.currency;
  const due = partial ? Number(amount) : invoice.balance;
  const unit = tender === "KHR" ? 1 : 0.01;
  const required = requiredTender(due, invoice.currency, tender, invoice.usdToKhrRate);
  const cashReceived = received === "" ? required : Number(received);
  const change = Math.max(0, cashReceived - required);
  const quick = (tender === "KHR" ? [5000, 10000, 20000, 50000, 100000] : [5, 10, 15, 20, 50, 100]).filter(value => value > required).slice(0, 3);
  const valid = due > 0 && due <= invoice.balance && (!cash || required > 0 && cashReceived >= required && cashReceived <= 9_000_000_000_000) && (!electronic(method) || verified && reference.trim());

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid || disabled) return;
    onPay({ requestKey: crypto.randomUUID(), method, scope: "TABLE", amount: due,
      received: cash ? cashReceived : null, reference: electronic(method) ? reference : null, verified });
  }

  return <form className="space-y-4 rounded-xl border bg-card p-4" onSubmit={submit}>
    <h2 className="text-lg font-semibold"><Message text="Take payment" /></h2>
    {!methods.length && <p className="text-sm"><Message text="No payment methods are available for your role." /></p>}
    <fieldset disabled={disabled || !methods.length} className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {[false, true].map(value => <Button key={String(value)} type="button" variant={partial === value ? "default" : "outline"}
          className="min-h-12" onClick={() => { setPartial(value); setAmount(""); setReceived(""); setVerified(false); }}>
          <Message text={value ? "Partial payment" : "Full payment"} />
        </Button>)}
      </div>
      <label className="grid gap-1 text-sm"><Message text="Payment amount" /> ({invoice.currency})
        <input type="number" required={partial} readOnly={!partial} className={input} min={invoice.currency === "KHR" ? 1 : .01}
          max={invoice.balance} step={invoice.currency === "KHR" ? 1 : .01} value={partial ? amount : invoice.balance}
          onChange={event => { setAmount(event.target.value); setReceived(""); setVerified(false); }} />
      </label>
      <div className="space-y-2"><p className="text-sm font-medium"><Message text="Payment method" /></p>
        <div className="grid grid-cols-2 gap-2">{methods.map(name => <Button type="button" key={name}
          variant={method === name ? "default" : "outline"} className="min-h-11 whitespace-normal"
          onClick={() => { setMethod(name); setReceived(""); setReference(""); setVerified(false); }}>{t(tenderNames[name] ?? name)}</Button>)}</div>
      </div>
      {cash && <>
        <label className="grid gap-1 text-sm"><Message text="Cash received in" /> {tender}
          <input required type="number" className={input} min={required} step={unit}
            value={received === "" ? required.toFixed(tender === "KHR" ? 0 : 2) : received} onChange={event => setReceived(event.target.value)} />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => setReceived("")}><Message text="Exact" /></Button>
          {quick.map(value => <Button key={value} type="button" variant="outline" onClick={() => setReceived(String(value))}>{money(value, tender)}</Button>)}
        </div>
        <div className="flex items-center justify-between rounded-lg bg-muted p-3"><Message text="Cash change" /><strong className="text-lg tabular-nums">{money(change, tender)}</strong></div>
      </>}
      {electronic(method) && <>
        <label className="grid gap-1 text-sm"><Message text="Merchant transaction reference" />
          <input required maxLength={100} className={input} value={reference} onChange={event => { setReference(event.target.value); setVerified(false); }} /></label>
        <label className="flex items-start gap-2 text-sm"><Checkbox required className="mt-1" checked={verified}
          onCheckedChange={checked => setVerified(checked === true)} /> <Message text="I verified the amount and reference in the merchant account." /></label>
      </>}
      <Button className="min-h-12 w-full" type="submit" disabled={!valid}><Message text="Confirm payment" /> · {money(due, invoice.currency)}</Button>
    </fieldset>
  </form>;
}
function RefundForm({ invoice, payment, busy, onClose, onRefund }: {
  invoice: Invoice; payment: Payment; busy: boolean; onClose: () => void;
  onRefund: (body: { requestKey: string } & Record<string, unknown>) => void;
}) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [verified, setVerified] = useState(false);
  const [quote, setQuote] = useState<RefundQuote | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (quote) {
      onRefund({ requestKey: crypto.randomUUID(), amount: quote.amount, expectedTenderAmount: quote.tenderAmount,
        reason, reference: reference || null, verified });
      return;
    }
    setLoading(true);
    setError("");
    try {
      const { data } = await axios.get<RefundQuote>(restaurantApi(billingApi.refundQuote(invoice.id, payment.id)), { params: { amount } });
      setQuote(data);
    } catch (failure) { setError(getApiErrorMessage(failure, "The refund could not be quoted.")); }
    finally { setLoading(false); }
  }

  return <form onSubmit={submit} className="space-y-3 rounded-xl border border-warning-border bg-card p-4">
    <h2 className="font-semibold"><Message text="Refund" /> {tenderNames[payment.method]}</h2>
    {error && <Alert role="alert" variant="destructive">{error}</Alert>}
    <p className="text-sm"><Message text="Available" /> {money(payment.refundable, invoice.currency)}</p>
    <fieldset disabled={busy || loading} className="space-y-2">
      <label className="grid gap-1 text-sm"><Message text="Refund amount in" /> {invoice.currency}<input required type="number" min={invoice.currency === "KHR" ? 1 : 0.01}
        max={payment.refundable} step={invoice.currency === "KHR" ? 1 : 0.01} className={input} value={amount}
        onChange={event => { setAmount(event.target.value); setQuote(null); setVerified(false); }} /></label>
      {quote && <>
        <p className="font-semibold"><Message text="Return" /> {money(quote.tenderAmount, quote.tenderCurrency)}</p>
        <label className="grid gap-1 text-sm"><Message text="Refund reason" /><input required maxLength={300} className={input}
          value={reason} onChange={event => setReason(event.target.value)} /></label>
        {electronic(payment.method) && <>
          <label className="grid gap-1 text-sm"><Message text="Refund transaction reference" /><input required maxLength={100} className={input}
            value={reference} onChange={event => setReference(event.target.value)} /></label>
          <label className="flex items-start gap-2 text-sm"><Checkbox required checked={verified} className="mt-1"
            onCheckedChange={checkedValue => setVerified((checkedValue === true))} /> <Message text="I verified the returned funds in the merchant account." /></label>
        </>}
      </>}
      <div className="flex gap-2">
        <Button type="submit">{quote ? "Record refund" : "Review refund"}</Button>
        <Button type="button" variant="outline" onClick={onClose}><Message text="Cancel" /></Button>
      </div>
    </fieldset>
  </form>;
}

