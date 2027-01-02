"use client";

import { translate } from "@/features/preferences/locale";
import Link from "next/link";
import axios from "axios";
import { RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/api-error";
import { useCart } from "./cart-store";
import { newCartId } from "./cart-id";
import { OrderCards } from "./order-cards";
import { guestHref, guestRoutes, type GuestLocale } from "./routes";
import type { LineInput, OrderPage, OrderingContext, Quote } from "./types";
import { useGuestData } from "./use-guest-data";

export function GuestOrders({ initial, lang, context }: { initial: OrderPage; lang: GuestLocale; context: OrderingContext }) {
  const router = useRouter();
  const { cart, update } = useCart(context.cartKey);
  const [busy, setBusy] = useState(false);
  async function reorder(id: number) {
    setBusy(true);
    try {
      const { data } = await axios.get<{ items: LineInput[]; quote: Quote }>(`/api/guest/orders/${id}/again`);
      let added = false;
      update(current => {
        if (current.attempt || current.items.length + data.items.length > 30) return current;
        added = true;
        return { ...current, items: [...current.items, ...data.items.map((item, index) => {
          const line = data.quote.items[index];
          return { ...item, key: newCartId(), name: line.name, nameKh: line.nameKh,
            variantName: line.variantName, variantNameKh: line.variantNameKh,
            options: line.modifiers, unitPrice: line.chargedUnitPrice };
        })] };
      });
      if (!added) { toast.info(translate(lang, "Review your cart before adding another item.")); return; }
      toast.success(translate(lang, "Added to your cart."));
      router.push(guestHref(guestRoutes.cart, lang));
    } catch (error) {
      toast.error(getApiErrorMessage(error, translate(lang, "Unable to review this cart.")));
    } finally { setBusy(false); }
  }
  const { data } = useGuestData(`/api/guest/orders?page=${initial.page}`, initial);
  function pageLink(page: number) {
    return guestHref(guestRoutes.orders, lang, new URLSearchParams({ page: String(page) }));
  }
  return <section>
    <div className="mb-4 flex items-center justify-between"><h1 className="text-2xl font-semibold">{translate(lang, "My orders")}</h1>
      <a className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground" href="#table-bill">{translate(lang, "View bill")}</a></div>
    <OrderCards orders={data.items} lang={lang} action={order =>
      context.sessionStatus === "OPEN" && !["CANCELLED", "REJECTED"].includes(order.status) &&
      <Button type="button" variant="outline" disabled={busy || !!cart.attempt} onClick={() => void reorder(order.id)}>
        <RotateCcw className="size-4" />{translate(lang, "Order again")}
      </Button>} />
    {(data.page > 1 || data.total > data.pageSize * data.page) &&
      <nav className="mt-5 flex items-center gap-4 text-sm" aria-label={translate(lang, "Order pages")}>
        {data.page > 1 && <Link className="underline" href={pageLink(data.page - 1)}>{translate(lang, "Previous")}</Link>}
        <span>{translate(lang, "Page")} {data.page}</span>
        {data.total > data.pageSize * data.page && <Link className="underline" href={pageLink(data.page + 1)}>{translate(lang, "Next")}</Link>}
      </nav>}
  </section>;
}
