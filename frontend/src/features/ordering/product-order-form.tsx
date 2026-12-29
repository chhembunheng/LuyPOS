"use client";

import { toast } from "sonner";

import { Checkbox } from "@/components/ui/checkbox";
import { translate } from "@/features/preferences/locale";
import { FieldSelect, SelectOption } from "@/components/field-select";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Minus, Plus, ShoppingBag } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { newCartId } from "./cart-id";
import type { CartItem } from "./cart-model";
import { useCart } from "./cart-store";
import { ProductPhotoCredits, formatMoney, localized } from "./guest-ui";
import { guestHref, guestRoutes, tableQuery, type GuestLocale } from "./routes";
import type { MenuProduct, OrderingContext } from "./types";

type FormProps = { context: OrderingContext; item: MenuProduct; lang: GuestLocale };

export function ProductOrderForm({ context, item, lang, editKey }: FormProps & { editKey?: string }) {
  const store = useCart(context.cartKey);
  const editing = store.cart.items.find((itemInCart) => itemInCart.key === editKey && itemInCart.productId === item.product.id);
  if (editKey && !editing) return <Link className="text-sm underline" href={guestHref(guestRoutes.cart, lang, tableQuery(context.tableQr))}>
    {translate(lang, "Back to cart")}
  </Link>;
  return <ProductEditor key={editing?.key ?? "new"} context={context} item={item} lang={lang} store={store} editing={editing} />;
}

function ProductEditor({ context, item, lang, store, editing }: FormProps & { store: ReturnType<typeof useCart>; editing?: CartItem }) {
  const { cart, update } = store;
  const [variantId, setVariantId] = useState(() => item.variants.some((value) => value.id === editing?.variantId)
    ? String(editing?.variantId) : "");
  const [selected, setSelected] = useState<number[]>(() =>
    item.groups.flatMap((group) => group.options.filter((option) => editing?.modifierIds.includes(option.id)).map((option) => option.id)));
  const [quantity, setQuantity] = useState(String(editing?.quantity ?? 1));
  const units = Number(quantity);
  const validQuantity = Number.isInteger(units) && units >= 1 && units <= 50;
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const { product, variants, groups } = item;
  const variant = variants.find((value) => value.id === Number(variantId));
  const chosen = groups.flatMap((group) => group.options.filter((option) => selected.includes(option.id)));
  const price = (variant?.unitPrice ?? product.unitPrice) + chosen.reduce((sum, option) => sum + option.additionalPrice, 0);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (product.soldOut || context.sessionStatus !== "OPEN" || !validQuantity) return;

    const invalid = groups.find((group) => {
      const count = group.options.filter((option) => selected.includes(option.id)).length;
      return count < group.minSelections || count > group.maxSelections;
    });
    if (invalid) {
      setNotice({ text: translate(lang, "Choose {min}–{max} for {name}.", {
        min: invalid.minSelections, max: invalid.maxSelections, name: localized(lang, invalid.name, invalid.nameKh),
      }), error: true });
      return;
    }

    const form = new FormData(event.currentTarget);
    let added = false;
    try {
      update((previous) => {
        if (previous.attempt || (!editing && previous.items.length >= 30)) return previous;
        added = true;
        const row = {
          key: editing?.key ?? newCartId(), productId: product.id, name: product.name, nameKh: product.nameKh,
          variantId: variant?.id ?? null, variantName: variant?.name ?? null, variantNameKh: variant?.nameKh ?? null,
          modifierIds: chosen.map((option) => option.id), options: chosen.map(({ name, nameKh }) => ({ name, nameKh })),
          quantity: units, instructions: String(form.get("instructions") ?? "").trim() || null,
          imageUrl: product.imageUrl, unitPrice: price,
        };
        return { ...previous, items: editing ? previous.items.map((current) => current.key === editing.key ? row : current) : [...previous.items, row] };
      });
      if (added) {
        setNotice(null);
        toast.success(translate(lang, editing ? "Cart item updated." : "Added to your cart."));
      } else setNotice({ text: translate(lang, "Review your cart before adding another item."), error: true });
    } catch {
      setNotice({ text: translate(lang, "Your browser could not save the cart."), error: true });
    }
  }

  return <section>
    <Button variant="outline" asChild className="mb-4 min-h-11 rounded-full">
      <Link href={guestHref(guestRoutes.menu, lang, tableQuery(context.tableQr))}><ArrowLeft aria-hidden="true" />{translate(lang, "Back to menu")}</Link>
    </Button>
    <div className={product.imageUrl ? "grid items-start gap-5 lg:grid-cols-[1.05fr_1fr] lg:gap-10" : "mx-auto max-w-2xl"}>
      {product.imageUrl && <div>
        <div className="relative aspect-[16/10] overflow-hidden rounded-[1.65rem] bg-muted lg:aspect-square">
          <Image alt="" src={product.imageUrl} fill unoptimized referrerPolicy="no-referrer"
            sizes="(min-width: 1024px) 560px, 100vw" className="object-cover" />
        </div>
        <ProductPhotoCredits images={[product.imageUrl]} lang={lang} />
      </div>}
      <div className="min-w-0">
        <h1 className="guest-title text-4xl font-semibold leading-tight [overflow-wrap:anywhere] sm:text-5xl">{localized(lang, product.name, product.nameKh)}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{localized(lang, product.description ?? "", product.descriptionKh)}</p>
        <p className="my-3 text-xl font-bold text-accent-foreground">{formatMoney(price, context.currency, lang)}</p>
        {product.soldOut && <Alert className="mb-3" variant="destructive" role="status">{translate(lang, "Sold out")}</Alert>}
        {context.sessionStatus !== "OPEN" && <Alert className="mb-3" variant="destructive" role="status">
          {translate(lang, "This table is no longer accepting orders.")}
        </Alert>}
        <form className="mt-4 grid gap-4" onSubmit={submit}>
          {variants.length > 0 && <label className="grid gap-1 text-sm font-medium">{translate(lang, "Variant")}
            <FieldSelect value={variantId} onValueChange={selectedValue => setVariantId(selectedValue)}>
              <SelectOption value="">{translate(lang, "Standard")} · {formatMoney(product.unitPrice, context.currency, lang)}</SelectOption>
              {variants.map((value) => <SelectOption key={value.id} value={value.id}>
                {localized(lang, value.name, value.nameKh)} · {formatMoney(value.unitPrice, context.currency, lang)}
              </SelectOption>)}
            </FieldSelect>
          </label>}
          {groups.map((group) => {
            const count = group.options.filter((option) => selected.includes(option.id)).length;
            return <fieldset className="rounded-2xl border bg-card px-4 pb-3" key={group.id}>
              <legend className="px-1 font-semibold">{localized(lang, group.name, group.nameKh)}</legend>
              <p className="my-2 text-sm text-muted-foreground">
                {translate(lang, "Choose")} {group.minSelections}–{group.maxSelections}
              </p>
              {group.options.map((option) => {
                const checked = selected.includes(option.id);
                return <label key={option.id} className="flex min-h-11 items-center gap-3 py-1 text-sm [overflow-wrap:anywhere]">
                  <Checkbox className="size-4 shrink-0"  checked={checked} disabled={!checked && count >= group.maxSelections}
                    onCheckedChange={checkedValue => setSelected((current) => (checkedValue === true) ? [...current, option.id] : current.filter((id) => id !== option.id))} />
                  <span>{localized(lang, option.name, option.nameKh)}</span>
                  {option.additionalPrice > 0 && <span className="ml-auto">+{formatMoney(option.additionalPrice, context.currency, lang)}</span>}
                </label>;
              })}
            </fieldset>;
          })}
          <div className="grid justify-items-start gap-2">
            <label htmlFor="guest-order-quantity" className="text-sm font-medium">{translate(lang, "Quantity")}</label>
            <div className="flex items-center gap-1 rounded-2xl border bg-card p-1">
              <Button type="button" variant="ghost" size="icon" className="size-11 rounded-xl"
                aria-label={translate(lang, "Decrease quantity")} disabled={units <= 1}
                onClick={() => setQuantity(String(Math.max(1, Math.trunc(units) - 1)))}>
                <Minus aria-hidden="true" />
              </Button>
              <Input id="guest-order-quantity" name="quantity" type="number" min={1} max={50} required value={quantity}
                onChange={event => setQuantity(event.target.value)}
                className="h-11 w-14 appearance-none border-0 text-center text-base tabular-nums shadow-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
              <Button type="button" variant="ghost" size="icon" className="size-11 rounded-xl"
                aria-label={translate(lang, "Increase quantity")} disabled={units >= 50}
                onClick={() => setQuantity(String(Math.min(50, Math.max(1, Math.trunc(units) + 1))))}>
                <Plus aria-hidden="true" />
              </Button>
            </div>
          </div>
          <label className="grid gap-1 text-sm font-medium">{translate(lang, "Special instructions")}
            <textarea className="min-h-24 rounded-2xl border border-input bg-card p-3 text-base" maxLength={300} name="instructions"
              defaultValue={editing?.instructions ?? ""} />
          </label>
          {notice && <Alert variant="destructive" role="alert">{notice.text}</Alert>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" className="min-h-12 flex-1 rounded-xl"
              disabled={product.soldOut || context.sessionStatus !== "OPEN" || !validQuantity || cart.attempt !== null}>
              <ShoppingBag aria-hidden="true" />
              {translate(lang, editing ? "Save item" : "Add to cart")}
              {validQuantity && <span className="tabular-nums">{formatMoney(price * units, context.currency, lang)}</span>}
            </Button>
            <Button asChild variant="outline" className="min-h-12 rounded-xl">
              <Link href={guestHref(guestRoutes.cart, lang, tableQuery(context.tableQr))}>{translate(lang, "View cart")}</Link>
            </Button>
          </div>
        </form>
      </div>
    </div>
  </section>;
}
