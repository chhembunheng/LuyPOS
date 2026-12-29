"use client";

import axios from "axios";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { translate } from "@/features/preferences/locale";
import { getApiErrorMessage } from "@/lib/api-error";
import { newCartId } from "./cart-id";
import { guestHref, guestRoutes, tableQuery, type GuestLocale } from "./routes";
import { useCart } from "./cart-store";
import type { MenuItem, MenuProduct, OrderingContext } from "./types";

export function QuickAdd({ item, context, lang }: { item: MenuItem; context: Pick<OrderingContext, "cartKey" | "sessionStatus" | "tableQr">; lang: GuestLocale }) {
  const router = useRouter();
  const { update, cart } = useCart(context.cartKey);
  const [busy, setBusy] = useState(false);
  const href = guestHref(`${guestRoutes.menu}/${item.id}`, lang, tableQuery(context.tableQr));
  async function add() {
    if (item.hasVariants) { router.push(href); return; }
    setBusy(true);
    try {
      const prefix = context.tableQr ? `tables/${context.tableQr}/` : "";
      const { data } = await axios.get<MenuProduct>(`/api/guest/${prefix}menu/products/${item.id}`);
      if (data.product.soldOut) throw new Error(translate(lang, "Sold out"));
      if (data.groups.length || data.variants.length) { router.push(href); return; }
      let added = false;
      update(current => {
        if (current.attempt) return current;
        const found = current.items.find(line => line.productId === item.id && !line.variantId && !line.modifierIds.length && !line.instructions);
        if (found?.quantity === 50 || (!found && current.items.length >= 30)) return current;
        added = true;
        return { ...current, items: found ? current.items.map(line => line.key === found.key ? { ...line, quantity: line.quantity + 1 } : line)
          : [...current.items, { key: newCartId(), productId: item.id, name: data.product.name, nameKh: data.product.nameKh,
            imageUrl: data.product.imageUrl, unitPrice: data.product.unitPrice, variantId: null, variantName: null, variantNameKh: null,
            quantity: 1, modifierIds: [], options: [], instructions: null }] };
      });
      if (added) toast.success(translate(lang, "Added to your cart."));
      else toast.info(translate(lang, "Review your cart before adding another item."));
    } catch (error) {
      toast.error(getApiErrorMessage(error, translate(lang, "Unable to review this cart.")));
    } finally { setBusy(false); }
  }
  return <Button type="button" className="min-h-10 rounded-xl" disabled={busy || !!cart.attempt || item.soldOut || context.sessionStatus !== "OPEN"}
    onClick={() => void add()}><Plus className="size-4" aria-hidden="true" />{translate(lang, "Add")}</Button>;
}
