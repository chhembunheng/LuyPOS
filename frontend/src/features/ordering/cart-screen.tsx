"use client";

import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/api-error";
import { newCartId } from "./cart-id";
import { cartPayload, type Attempt } from "./cart-model";
import { useCart } from "./cart-store";
import { formatMoney, localized, Totals } from "./guest-ui";
import { guestHref, guestRoutes, type GuestLocale } from "./routes";
import type { Order, OrderingContext, Quote } from "./types";

export function CartScreen({ context, lang }: { context: OrderingContext; lang: GuestLocale }) {
  const { cart, update } = useCart(context.cartKey);
  const [review, setReview] = useState<{ draft: string; quote: Quote }>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const router = useRouter();
  const khmer = lang === "km";
  const payload = cartPayload(cart.items);
  const draft = JSON.stringify(payload);
  const quote = review?.draft === draft ? review.quote : undefined;
  const hold = cart.attempt !== null;
  const accepting = context.sessionStatus === "OPEN";

  async function reviewPrices() {
    setNotice("");
    setBusy(true);
    setReview(undefined);
    try {
      const { data } = await axios.post<Quote>("/api/guest/orders/quote", { items: payload });
      setReview({ draft, quote: data });
    } catch (error) {
      setNotice(getApiErrorMessage(error, "Unable to review this cart."));
    } finally {
      setBusy(false);
    }
  }

  async function send(attempt: Attempt) {
    setNotice("");
    setBusy(true);
    try {
      const { data } = await axios.post<Order>("/api/guest/orders", attempt);
      update((current) => current.attempt?.idempotencyKey === attempt.idempotencyKey ? { items: [], attempt: null } : current);
      router.replace(guestHref(guestRoutes.orders, lang, new URLSearchParams({ submitted: String(data.id) })));
      router.refresh();
    } catch (error) {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      if (status === 400 || status === 409 || status === 413 || status === 429) {
        update((current) => current.attempt?.idempotencyKey === attempt.idempotencyKey ? { ...current, attempt: null } : current);
        setReview(undefined);
        setNotice(getApiErrorMessage(error, "Review the cart and try again."));
      } else {
        setNotice(status === 401 ? "This table session has ended." : "The order response was interrupted. Retry this submission to check the same order.");
      }
    } finally {
      setBusy(false);
    }
  }

  function place() {
    if (!quote || !accepting) return;
    try {
      const saved = update((current) => {
        if (current.attempt || JSON.stringify(cartPayload(current.items)) !== draft) return current;
        return { ...current, attempt: { idempotencyKey: newCartId(), quoteVersion: quote.version, items: payload } };
      });
      if (saved.attempt) void send(saved.attempt);
    } catch {
      setNotice("Your browser could not save the order for retry.");
    }
  }

  return <section>
    <h1 className="text-3xl font-semibold">{khmer ? "កន្ត្រក" : "Your cart"}</h1>
    {cart.items.length === 0 && <p className="mt-4 text-sm text-slate-600">{khmer ? "កន្ត្រករបស់អ្នកទទេ។" : "Your cart is empty."}</p>}
    <div className="my-5 grid gap-3">
      {cart.items.map((item, index) => <article className="rounded-lg border border-slate-200 bg-white p-4" key={item.key}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">{localized(lang, item.name, item.nameKh)}</h2>
            {item.variantName && <p className="text-sm">{localized(lang, item.variantName, item.variantNameKh)}</p>}
            {item.options.length > 0 && <p className="text-sm text-slate-600">
              {item.options.map((option) => localized(lang, option.name, option.nameKh)).join(" · ")}
            </p>}
            {item.instructions && <p className="mt-1 text-sm text-slate-600">{item.instructions}</p>}
          </div>
          {quote?.items[index] && <span className="font-medium">{formatMoney(quote.items[index].lineTotal, quote.currency, lang)}</span>}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button size="sm" type="button" variant="outline" aria-label={khmer ? "បន្ថយចំនួន" : "Decrease quantity"}
            disabled={busy || hold || item.quantity <= 1} onClick={() => update((state) => ({ ...state, items: state.items.map((row) =>
              row.key === item.key ? { ...row, quantity: row.quantity - 1 } : row) }))}>−</Button>
          <span className="min-w-6 text-center text-sm">{item.quantity}</span>
          <Button size="sm" type="button" variant="outline" aria-label={khmer ? "បង្កើនចំនួន" : "Increase quantity"}
            disabled={busy || hold || item.quantity >= 50} onClick={() => update((state) => ({ ...state, items: state.items.map((row) =>
              row.key === item.key ? { ...row, quantity: row.quantity + 1 } : row) }))}>+</Button>
          <Button size="sm" type="button" variant="ghost" disabled={busy || hold} className="ml-auto"
            onClick={() => update((state) => ({ ...state, items: state.items.filter((row) => row.key !== item.key) }))}>
            {khmer ? "ដកចេញ" : "Remove"}
          </Button>
          {!hold && !busy && accepting && <Button asChild size="sm" variant="ghost">
            <Link href={guestHref(`${guestRoutes.menu}/${item.productId}`, lang, new URLSearchParams({ edit: item.key }))}>
              {khmer ? "កែប្រែ" : "Edit"}
            </Link>
          </Button>}
        </div>
      </article>)}
    </div>
    {quote && <div className="mb-4 rounded-lg border border-slate-200 bg-white p-4"><Totals amounts={quote.amounts} currency={quote.currency} lang={lang} /></div>}
    {notice && <Alert className="mb-4" variant="destructive" role="alert">{notice}</Alert>}
    {!accepting && !hold && <p className="mb-4 text-sm">{khmer ? "តុនេះបានស្នើសុំវិក្កយបត្រ។" : "This table is no longer accepting orders."}</p>}
    <div className="flex flex-wrap gap-2">
      {cart.attempt ? <Button type="button" disabled={busy} onClick={() => void send(cart.attempt!)}>
        {khmer ? "ព្យាយាមម្ដងទៀត" : "Retry submission"}
      </Button> : cart.items.length > 0 && accepting && (quote ?
        <Button type="button" disabled={busy} onClick={place}>{khmer ? "បញ្ជូនការកុម្ម៉ង់" : "Place order"}</Button> :
        <Button type="button" disabled={busy} onClick={() => void reviewPrices()}>{khmer ? "ពិនិត្យតម្លៃ" : "Review prices"}</Button>)}
      <Button asChild variant="outline"><Link href={guestHref(guestRoutes.menu, lang)}>{khmer ? "មើលបញ្ជីមុខម្ហូប" : "Browse menu"}</Link></Button>
    </div>
  </section>;
}
