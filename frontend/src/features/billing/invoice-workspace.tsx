"use client";

import axios from "axios";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { can, type EmployeeSession } from "@/features/identity/access";
import { getApiErrorMessage } from "@/lib/api-error";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";
import { money, orderNumber, readable, receiptDate, tenderNames } from "./display";
import { billingApi, invoiceRoute, receiptPage, restaurantApi } from "./routes";
import type { Invoice, Payment, PaymentResult, RefundResult } from "./types";
import { useFinancialCommand } from "./use-financial-command";

const input = "min-h-11 w-full rounded-md border border-slate-300 bg-white px-3";
type PayScope = "TABLE" | "ITEMS" | "ORDER" | "EQUAL";
type RefundQuote = { amount: number; tenderAmount: number; tenderCurrency: string };
const electronic = (method: string) => method === "KHQR" || method === "BANK_TRANSFER";

export function InvoiceWorkspace({ initial, employee }: { initial: Invoice; employee: EmployeeSession }) {
  const [invoice, setInvoice] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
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
    setMessage("");
    try { await action(); }
    catch (failure) { setError(getApiErrorMessage(failure, "The transaction could not be completed. Check its status before retrying.")); }
    finally { setBusy(false); }
  }

  function received(result: PaymentResult | RefundResult) {
    setInvoice(result.invoice);
    if ("payment" in result) {
      setMessage(result.payment.change > 0
        ? `Payment recorded. Change due ${money(result.payment.change, result.payment.tenderCurrency)}.`
        : "Payment recorded.");
    } else {
      setMessage("Refund recorded.");
      setRefunding(null);
    }
  }

  const checkout = () => void run(async () => {
    if (!window.confirm("Close this table and end guest access?")) return;
    const response = await axios.post<Invoice>(restaurantApi(billingApi.checkout(id)));
    setInvoice(response.data);
    setMessage("Checkout complete. The table is ready for cleaning.");
  });

  return <section className="max-w-7xl space-y-4">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-3xl font-semibold">{invoice.number}</h1>
        <p className="text-slate-600">Table {invoice.tableNumber} · {readable(invoice.state)}{invoice.checkedOutAt && " · Checked out"}</p></div>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline"><Link href={invoiceRoute}>Invoices</Link></Button>
        <Button asChild variant="secondary"><Link href={receiptPage(id)} target="_blank" rel="noopener">Print receipt</Link></Button>
        {!invoice.checkedOutAt && invoice.balance === 0 && can(employee, "table.close") &&
          <Button type="button" disabled={busy || !!pending} onClick={checkout}>Check out table</Button>}
      </div>
    </header>
    {error && <Alert role="alert" variant="destructive">{error}</Alert>}
    {message && <Alert role="status">{message}</Alert>}
    {pending && <Alert className="flex flex-wrap items-center justify-between gap-3" role="status">
      <span>A payment or refund may have been recorded. Recover its result before submitting another.</span>
      <Button type="button" disabled={busy} onClick={() => void run(async () => received(await send(pending)))}>Retry last transaction</Button>
    </Alert>}
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-4">
        <div className="overflow-x-auto rounded-xl border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-slate-50"><tr>
              {["Item", "Qty", "Unit price", "Total", "Balance"].map(label => <th scope="col" className="p-3" key={label}>{label}</th>)}
            </tr></thead>
            <tbody>{invoice.items.map(line => <tr key={line.id} className="border-b last:border-0">
              <th scope="row" className="p-3 font-medium">{line.name}{line.variant && ` · ${line.variant}`}
                <small className="block text-slate-500">{orderNumber(line.orderId)}{line.modifiers.length > 0 && ` · ${line.modifiers.join(", ")}`}</small>
              </th><td className="p-3">{line.quantity}</td><td className="p-3">{money(line.unitPrice, invoice.currency)}</td>
              <td className="p-3">{money(line.total, invoice.currency)}</td><td className="p-3">{money(line.balance, invoice.currency)}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Payment history</h2>
          {!invoice.payments.length && <p className="text-sm">No payments recorded.</p>}
          {invoice.payments.map(payment => <article key={payment.id} className="space-y-2 rounded-xl border bg-white p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><p className="font-semibold">{tenderNames[payment.method]} · {money(payment.amount, invoice.currency)}</p>
                <p className="text-sm text-slate-600">{payment.cashier} · {receiptDate(payment.createdAt, invoice.brand.timeZone)}
                  {payment.reference && ` · ${payment.reference}`}</p>
                <p className="text-sm">Received {money(payment.received, payment.tenderCurrency)}
                  {payment.change > 0 && ` · Change ${money(payment.change, payment.tenderCurrency)}`}</p></div>
              <div className="flex gap-2">
                <Button size="sm" asChild variant="outline"><Link href={receiptPage(id, payment.id)} target="_blank" rel="noopener">Print payment</Link></Button>
                {can(employee, "payment.refund") && payment.status === "SUCCESS" && payment.refundable > 0 &&
                  <Button size="sm" type="button" variant="outline" disabled={busy || !!pending} onClick={() => setRefunding(payment)}>Refund</Button>}
              </div>
            </div>
            {payment.refunds.map(refund => <p className="border-t pt-2 text-sm" key={refund.id}>
              Refund {money(refund.amount, invoice.currency)} · {refund.cashier} · {receiptDate(refund.createdAt, invoice.brand.timeZone)} · {refund.reason}
              {refund.reference && ` · ${refund.reference}`}
            </p>)}
          </article>)}
        </section>
      </div>
      <aside className="space-y-4">
        <div className="rounded-xl border bg-white p-4">
          <dl className="grid grid-cols-[1fr_auto] gap-2 text-sm">
            <dt>Subtotal</dt><dd>{money(invoice.subtotal, invoice.currency)}</dd>
            {invoice.discount > 0 && <><dt>Discount</dt><dd>−{money(invoice.discount, invoice.currency)}</dd></>}
            <dt>Tax</dt><dd>{money(invoice.tax, invoice.currency)}</dd>
            <dt>Service charge</dt><dd>{money(invoice.serviceCharge, invoice.currency)}</dd>
            <dt className="font-semibold">Invoice total</dt><dd className="font-semibold">{money(invoice.total, invoice.currency)}</dd>
            <dt>Net paid</dt><dd>{money(invoice.netPaid, invoice.currency)}</dd>
            {invoice.refunded > 0 && <><dt>Refunded</dt><dd>{money(invoice.refunded, invoice.currency)}</dd></>}
            <dt className="border-t pt-2 text-lg font-semibold">Balance due</dt><dd className="border-t pt-2 text-lg font-semibold">{money(invoice.balance, invoice.currency)}</dd>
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
  const methods = invoice.paymentMethods.filter(method => method !== "KHQR" || employee.permissions.includes("payment.khqr"));
  const [method, setMethod] = useState(methods[0] ?? "");
  const [scope, setScope] = useState<PayScope>("TABLE");
  const [order, setOrder] = useState("");
  const [items, setItems] = useState<number[]>([]);
  const [parts, setParts] = useState("2");
  const [amount, setAmount] = useState("");
  const [received, setReceived] = useState("");
  const [reference, setReference] = useState("");
  const [verified, setVerified] = useState(false);
  const cash = method === "CASH_USD" || method === "CASH_KHR";
  const tender = cash ? method.slice(5) : invoice.currency;
  const orders = [...new Set(invoice.items.filter(x => x.balance > 0).map(x => x.orderId))];

  function submit(event: FormEvent) {
    event.preventDefault();
    onPay({
      requestKey: crypto.randomUUID(), method, scope: scope === "EQUAL" ? "TABLE" : scope,
      orderId: scope === "ORDER" ? Number(order) : null, itemIds: scope === "ITEMS" ? items : [],
      equalParts: scope === "EQUAL" ? Number(parts) : null, amount: amount ? Number(amount) : null,
      received: cash ? Number(received) : null, reference: electronic(method) ? reference : null, verified,
    });
  }
  return <form className="space-y-3 rounded-xl border bg-white p-4" onSubmit={submit}>
    <h2 className="text-lg font-semibold">Take payment</h2>
    {!methods.length && <p className="text-sm">No payment methods are available for your role.</p>}
    <fieldset disabled={disabled || !methods.length} className="space-y-3">
      <label className="grid gap-1 text-sm">Apply payment to<select className={input} value={scope} onChange={event => {
        setScope(event.target.value as PayScope); setAmount(""); setReceived("");
      }}>
        <option value="TABLE">Table balance</option><option value="ITEMS">Selected items</option>
        <option value="ORDER">One order</option><option value="EQUAL">Equal share</option>
      </select></label>
      {scope === "ORDER" && <label className="grid gap-1 text-sm">Order<select required className={input} value={order} onChange={event => setOrder(event.target.value)}>
        <option value="">Choose an order</option>{orders.map(id => <option key={id} value={id}>{orderNumber(id)}</option>)}
      </select></label>}
      {scope === "ITEMS" && <fieldset className="max-h-44 overflow-y-auto"><legend className="text-sm font-medium">Items to pay</legend>
        {invoice.items.filter(line => line.balance > 0).map(line => <label className="my-1 flex items-center gap-2 text-sm" key={line.id}>
          <input type="checkbox" checked={items.includes(line.id)} onChange={event => setItems(event.target.checked ? [...items, line.id] : items.filter(id => id !== line.id))} />
          {line.name} · {money(line.balance, invoice.currency)}</label>)}</fieldset>}
      {scope === "EQUAL" && <label className="grid gap-1 text-sm">Remaining shares
        <input type="number" className={input} required min="2" max="100" step="1" value={parts} onChange={event => setParts(event.target.value)} />
      </label>}
      <label className="grid gap-1 text-sm">Amount in {invoice.currency} <input type="number" className={input} min={invoice.currency === "KHR" ? 1 : 0.01}
        required={electronic(method)} step={invoice.currency === "KHR" ? 1 : 0.01}
        placeholder={electronic(method) ? "Enter the verified amount" : scope === "EQUAL" ? "Full share" : "Full selected balance"}
        value={amount} onChange={event => setAmount(event.target.value)} /></label>
      <label className="grid gap-1 text-sm">Method<select className={input} value={method} onChange={event => {
        setMethod(event.target.value); setReceived(""); setReference(""); setVerified(false);
      }}>{methods.map(name => <option value={name} key={name}>{tenderNames[name]}</option>)}</select></label>
      {cash && <label className="grid gap-1 text-sm">Cash received in {tender}<input required type="number" className={input}
        min={tender === "KHR" ? 1 : 0.01} step={tender === "KHR" ? 1 : 0.01} value={received} onChange={event => setReceived(event.target.value)} /></label>}
      {electronic(method) && <>
        <label className="grid gap-1 text-sm">Merchant transaction reference
          <input required maxLength={100} className={input} value={reference} onChange={event => setReference(event.target.value)} /></label>
        <label className="flex items-start gap-2 text-sm"><input required className="mt-1" type="checkbox" checked={verified}
          onChange={event => setVerified(event.target.checked)} /> I verified the amount and reference in the merchant account.</label>
      </>}
      <Button className="w-full" type="submit" disabled={scope === "ITEMS" && !items.length}>Record payment</Button>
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

  return <form onSubmit={submit} className="space-y-3 rounded-xl border border-orange-300 bg-white p-4">
    <h2 className="font-semibold">Refund {tenderNames[payment.method]}</h2>
    {error && <Alert role="alert" variant="destructive">{error}</Alert>}
    <p className="text-sm">Available {money(payment.refundable, invoice.currency)}</p>
    <fieldset disabled={busy || loading} className="space-y-2">
      <label className="grid gap-1 text-sm">Refund amount in {invoice.currency}<input required type="number" min={invoice.currency === "KHR" ? 1 : 0.01}
        max={payment.refundable} step={invoice.currency === "KHR" ? 1 : 0.01} className={input} value={amount}
        onChange={event => { setAmount(event.target.value); setQuote(null); setVerified(false); }} /></label>
      {quote && <>
        <p className="font-semibold">Return {money(quote.tenderAmount, quote.tenderCurrency)}</p>
        <label className="grid gap-1 text-sm">Refund reason<input required maxLength={300} className={input}
          value={reason} onChange={event => setReason(event.target.value)} /></label>
        {electronic(payment.method) && <>
          <label className="grid gap-1 text-sm">Refund transaction reference<input required maxLength={100} className={input}
            value={reference} onChange={event => setReference(event.target.value)} /></label>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" required checked={verified} className="mt-1"
            onChange={event => setVerified(event.target.checked)} /> I verified the returned funds in the merchant account.</label>
        </>}
      </>}
      <div className="flex gap-2">
        <Button type="submit">{quote ? "Record refund" : "Review refund"}</Button>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
      </div>
    </fieldset>
  </form>;
}

