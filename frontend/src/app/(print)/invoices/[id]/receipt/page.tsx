import Image from "next/image";
import { notFound } from "next/navigation";
import { money, readable, receiptDate, tenderNames } from "@/features/billing/display";
import { billingApi } from "@/features/billing/routes";
import { billingRead } from "@/features/billing/server";
import { ThermalPrint } from "@/features/billing/thermal-print";
import type { Invoice } from "@/features/billing/types";
import { requirePermission } from "@/features/identity/session";

export default async function ReceiptPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ payment?: string }>;
}) {
  await requirePermission("payment.view");
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) notFound();
  const invoice = await billingRead<Invoice>(billingApi.invoice(id));
  const selected = (await searchParams).payment;
  const payments = selected ? invoice.payments.filter(payment => String(payment.id) === selected) : invoice.payments;
  if (selected && !payments.length) notFound();
  const items = selected ? invoice.items.filter(item => payments[0].allocations.some(allocation => allocation.itemId === item.id)) : invoice.items;
  const { brand, currency } = invoice;

  return <ThermalPrint defaultWidth={invoice.receiptPaperWidth}>
    <header>
      {/* eslint-disable-next-line @next/next/no-img-element -- The installation owns the HTTPS logo URL. */}
      {brand.logoUrl && <img src={brand.logoUrl} alt="" />}
      <h1>{brand.nameEn}</h1>
      <p lang="km">{brand.nameKh}</p>
      {brand.address && <p>{brand.address}</p>}
      {brand.phone && <p>{brand.phone}</p>}
      {brand.header && <p className="whitespace-pre-line">{brand.header}</p>}
    </header>
    <section>
      <div className="thermal-line"><strong>{invoice.number}</strong><strong>Table {invoice.tableNumber}</strong></div>
      <p>{selected ? "Payment receipt" : invoice.checkedOutAt ? "Checkout receipt" : "Open invoice"} · {readable(invoice.state)}</p>
      <p>{receiptDate(invoice.createdAt, brand.timeZone)}</p><p>Cashier {invoice.cashier}</p>
    </section>
    <section aria-label="Invoice items">
      {items.map(item => <div className="thermal-entry" key={item.id}>
        <p className="thermal-line"><strong>{item.name}{item.variant && ` · ${item.variant}`}</strong>
          <span>{money(selected ? payments[0].allocations.find(x => x.itemId === item.id)?.amount ?? 0 : item.total, currency)}</span></p>
        {item.nameKh && <p lang="km">{item.nameKh}{item.variantKh && ` · ${item.variantKh}`}</p>}
        <p>{item.quantity} × {money(item.unitPrice, currency)}</p>
        {!!item.modifiers.length && <p>{item.modifiers.join(" · ")}</p>}
      </div>)}
    </section>
    <section aria-label="Invoice totals">
      <p className="thermal-line"><span>Subtotal</span><span>{money(invoice.subtotal, currency)}</span></p>
      <p className="thermal-line"><span>Discount</span><span>{money(invoice.discount, currency)}</span></p>
      <p className="thermal-line"><span>Tax</span><span>{money(invoice.tax, currency)}</span></p>
      <p className="thermal-line"><span>Service charge</span><span>{money(invoice.serviceCharge, currency)}</span></p>
      <p className="thermal-line"><strong>Total USD</strong><strong>{money(invoice.totalUsd, "USD")}</strong></p>
      <p className="thermal-line"><strong>Total KHR</strong><strong>{money(invoice.totalKhr, "KHR")}</strong></p>
      <p>Rate {invoice.usdToKhrRate} KHR / USD</p>
    </section>
    <section aria-label="Payments">
      {payments.map(payment => <div key={payment.id} className="thermal-entry">
        <p className="thermal-line"><strong>{tenderNames[payment.method]}</strong><strong>{money(payment.amount, currency)}</strong></p>
        <p>{payment.cashier} · {receiptDate(payment.createdAt, brand.timeZone)}</p>
        {payment.reference && <p>Ref {payment.reference}</p>}
        <p className="thermal-line"><span>Amount received</span><span>{money(payment.received, payment.tenderCurrency)}</span></p>
        <p className="thermal-line"><span>Change</span><span>{money(payment.change, payment.tenderCurrency)}</span></p>
        {payment.refunds.map(refund => <p key={refund.id} className="thermal-line">
          <span>Refund · {receiptDate(refund.createdAt, brand.timeZone)}</span><span>{money(refund.tenderAmount, payment.tenderCurrency)}</span></p>)}
      </div>)}
      {!payments.length && <p>No payments recorded</p>}
      {!selected && <p className="thermal-line"><strong>Balance</strong><strong>{money(invoice.balance, currency)}</strong></p>}
    </section>
    <footer className="text-center">
      {brand.footer && <p className="whitespace-pre-line">{brand.footer}</p>}
      <Image className="thermal-wordmark" src="/brand/receipt-black.svg"
        alt="LuyPOS — លុយ ភី អូ អេស" width={325} height={116} loading="eager" unoptimized />
    </footer>
  </ThermalPrint>;
}

