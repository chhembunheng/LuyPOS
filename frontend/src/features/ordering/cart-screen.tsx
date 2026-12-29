"use client";

import { translate } from "@/features/preferences/locale";
import axios from "axios";
import { toast } from "sonner";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/api-error";
import { newCartId, newGuestCredential } from "./cart-id";
import { cartPayload, type Attempt } from "./cart-model";
import { useCart } from "./cart-store";
import { formatMoney, localized, Totals } from "./guest-ui";
import { guestHref, guestOrderPath, guestRoutes, tableQuery, type GuestLocale } from "./routes";
import type { Order, OrderingContext, Quote } from "./types";

export function CartScreen({ context, lang }: { context: OrderingContext; lang: GuestLocale }) {
  const { cart, update } = useCart(context.cartKey);
  const [review, setReview] = useState<{ draft: string; quote: Quote }>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const router = useRouter();
  const payload = cartPayload(cart.items);
  const draft = JSON.stringify(payload);
  const quote = review?.draft === draft ? review.quote : undefined;
  const hold = cart.attempt !== null;
  const accepting = context.sessionStatus === "OPEN";
  const orderPath = `/api/guest/${guestOrderPath(context.tableQr)}`;

  async function reviewPrices() {
    setNotice("");
    setBusy(true);
    setReview(undefined);
    try {
      const { data } = await axios.post<Quote>(`${orderPath}/quote`, { items: payload });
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
      const { credential, ...order } = attempt;
      const { data } = await axios.post<Order>(orderPath, context.tableQr ? { credential, order } : order);
      update((current) => current.attempt?.idempotencyKey === attempt.idempotencyKey ? { items: [], attempt: null } : current);
      toast.success(`${translate(lang, "Order sent")} ${data.number}`);
      router.replace(guestHref(guestRoutes.orders, lang));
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
        return { ...current, attempt: { idempotencyKey: newCartId(), quoteVersion: quote.version, items: payload,
          ...(context.tableQr ? { credential: newGuestCredential() } : {}) } };
      });
      if (saved.attempt) void send(saved.attempt);
    } catch {
      setNotice("Your browser could not save the order for retry.");
    }
  }

  return <section>
    <h1 className="guest-title text-4xl font-semibold sm:text-5xl">{translate(lang, "Your cart")}</h1>
    {cart.items.length === 0 && <div className="mt-5 rounded-3xl border bg-card p-8 text-center">
      <ShoppingBag className="mx-auto mb-3 size-7 text-accent-foreground" aria-hidden="true" />
      <p className="text-sm text-muted-foreground">{translate(lang, "Your cart is empty.")}</p>
    </div>}
    <div className="my-5 grid gap-3">
      {cart.items.map((item, index) => <article className="rounded-2xl border bg-card p-4 sm:p-5" key={item.key}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">{localized(lang, item.name, item.nameKh)}</h2>
            {item.variantName && <p className="text-sm">{localized(lang, item.variantName, item.variantNameKh)}</p>}
            {item.options.length > 0 && <p className="text-sm text-muted-foreground">
              {item.options.map((option) => localized(lang, option.name, option.nameKh)).join(" · ")}
            </p>}
            {item.instructions && <p className="mt-1 text-sm text-muted-foreground">{item.instructions}</p>}
          </div>
          {quote?.items[index] && <span className="font-medium">{formatMoney(quote.items[index].lineTotal, quote.currency, lang)}</span>}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button size="icon" className="size-11 rounded-xl" type="button" variant="outline" aria-label={translate(lang, "Decrease quantity")}
            disabled={busy || hold || item.quantity <= 1} onClick={() => update((state) => ({ ...state, items: state.items.map((row) =>
              row.key === item.key ? { ...row, quantity: row.quantity - 1 } : row) }))}>−</Button>
          <span className="min-w-6 text-center text-sm">{item.quantity}</span>
          <Button size="icon" className="size-11 rounded-xl" type="button" variant="outline" aria-label={translate(lang, "Increase quantity")}
            disabled={busy || hold || item.quantity >= 50} onClick={() => update((state) => ({ ...state, items: state.items.map((row) =>
              row.key === item.key ? { ...row, quantity: row.quantity + 1 } : row) }))}>+</Button>
          <Button type="button" variant="ghost" disabled={busy || hold} className="ml-auto min-h-11 rounded-xl"
            onClick={() => update((state) => ({ ...state, items: state.items.filter((row) => row.key !== item.key) }))}>
            {translate(lang, "Remove")}
          </Button>
          {!hold && !busy && accepting && <Button asChild variant="ghost" className="min-h-11 rounded-xl">
            <Link href={guestHref(`${guestRoutes.menu}/${item.productId}`, lang, tableQuery(context.tableQr, new URLSearchParams({ edit: item.key })))}>
              {translate(lang, "Edit")}
            </Link>
          </Button>}
        </div>
      </article>)}
    </div>
    {quote && <div className="mb-4 rounded-2xl border bg-card p-5"><Totals amounts={quote.amounts} currency={quote.currency} lang={lang} /></div>}
    {notice && <Alert className="mb-4" variant="destructive" role="alert">{notice}</Alert>}
    {!accepting && !hold && <p className="mb-4 text-sm">{translate(lang, "This table is no longer accepting orders.")}</p>}
    <div className="flex flex-wrap gap-2">
      {cart.attempt ? <Button type="button" className="min-h-12 rounded-xl" disabled={busy} onClick={() => void send(cart.attempt!)}>
        {translate(lang, "Retry submission")}
      </Button> : cart.items.length > 0 && accepting && (quote ?
        <Button type="button" className="min-h-12 rounded-xl" disabled={busy} onClick={place}>{translate(lang, "Place order")}</Button> :
        <Button type="button" className="min-h-12 rounded-xl" disabled={busy} onClick={() => void reviewPrices()}>{translate(lang, "Review prices")}</Button>)}
      <Button asChild variant={cart.items.length ? "outline" : "default"} className="min-h-12 rounded-xl"><Link href={guestHref(guestRoutes.menu, lang, tableQuery(context.tableQr))}>{translate(lang, "Browse menu")}</Link></Button>
    </div>
  </section>;
}
