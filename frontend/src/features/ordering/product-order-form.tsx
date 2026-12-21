"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { newCartId } from "./cart-id";
import type { CartItem } from "./cart-model";
import { useCart } from "./cart-store";
import { formatMoney, localized } from "./guest-ui";
import { guestHref, guestRoutes, type GuestLocale } from "./routes";
import type { MenuProduct, OrderingContext } from "./types";

type FormProps = { context: OrderingContext; item: MenuProduct; lang: GuestLocale };

export function ProductOrderForm({ context, item, lang, editKey }: FormProps & { editKey?: string }) {
  const store = useCart(context.cartKey);
  const editing = store.cart.items.find((itemInCart) => itemInCart.key === editKey && itemInCart.productId === item.product.id);
  if (editKey && !editing) return <Link className="text-sm underline" href={guestHref(guestRoutes.cart, lang)}>
    {lang === "km" ? "ត្រឡប់ទៅកន្ត្រក" : "Back to cart"}
  </Link>;
  return <ProductEditor key={editing?.key ?? "new"} context={context} item={item} lang={lang} store={store} editing={editing} />;
}

function ProductEditor({ context, item, lang, store, editing }: FormProps & { store: ReturnType<typeof useCart>; editing?: CartItem }) {
  const { cart, update } = store;
  const [variantId, setVariantId] = useState(() => item.variants.some((value) => value.id === editing?.variantId)
    ? String(editing?.variantId) : "");
  const [selected, setSelected] = useState<number[]>(() =>
    item.groups.flatMap((group) => group.options.filter((option) => editing?.modifierIds.includes(option.id)).map((option) => option.id)));
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const { product, variants, groups } = item;
  const variant = variants.find((value) => value.id === Number(variantId));
  const chosen = groups.flatMap((group) => group.options.filter((option) => selected.includes(option.id)));
  const price = (variant?.unitPrice ?? product.unitPrice) + chosen.reduce((sum, option) => sum + option.additionalPrice, 0);
  const khmer = lang === "km";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (product.soldOut || context.sessionStatus !== "OPEN") return;

    const invalid = groups.find((group) => {
      const count = group.options.filter((option) => selected.includes(option.id)).length;
      return count < group.minSelections || count > group.maxSelections;
    });
    if (invalid) {
      setNotice({ text: khmer ? `សូមជ្រើសរើស ${invalid.minSelections}–${invalid.maxSelections} សម្រាប់ ${invalid.nameKh ?? invalid.name}។`
        : `Choose ${invalid.minSelections}–${invalid.maxSelections} options for ${invalid.name}.`, error: true });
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
          quantity: Number(form.get("quantity")), instructions: String(form.get("instructions") ?? "").trim() || null,
        };
        return { ...previous, items: editing ? previous.items.map((current) => current.key === editing.key ? row : current) : [...previous.items, row] };
      });
      setNotice(added ? { text: editing ? (khmer ? "បានធ្វើបច្ចុប្បន្នភាពកន្ត្រក។" : "Cart item updated.") :
        (khmer ? "បានបន្ថែមទៅកន្ត្រក។" : "Added to your cart."), error: false } :
        { text: khmer ? "សូមពិនិត្យកន្ត្រករបស់អ្នក។" : "Review your cart before adding another item.", error: true });
    } catch {
      setNotice({ text: "Your browser could not save the cart.", error: true });
    }
  }

  return <section className="grid gap-4">
    <Link className="text-sm underline" href={guestHref(guestRoutes.menu, lang)}>{khmer ? "ត្រឡប់ទៅបញ្ជីមុខម្ហូប" : "Back to menu"}</Link>
    {product.imageUrl && <Image alt="" src={product.imageUrl} unoptimized referrerPolicy="no-referrer" width={700} height={350}
      className="max-h-64 w-full rounded-xl object-cover" />}
    <div>
      <h1 className="text-3xl font-semibold">{localized(lang, product.name, product.nameKh)}</h1>
      <p className="mt-2 text-sm text-slate-600">{localized(lang, product.description ?? "", product.descriptionKh)}</p>
    </div>
    {product.soldOut && <Alert variant="destructive" role="status">{khmer ? "អស់ពីស្តុក" : "Sold out"}</Alert>}
    {context.sessionStatus !== "OPEN" && <Alert variant="destructive" role="status">
      {khmer ? "តុនេះបានស្នើសុំវិក្កយបត្រ។" : "This table is no longer accepting orders."}
    </Alert>}
    <form className="grid gap-4" onSubmit={submit}>
      {variants.length > 0 && <label className="grid gap-1 text-sm font-medium">{khmer ? "ប្រភេទ" : "Variant"}
        <select className="h-11 rounded-md border border-slate-300 bg-white px-2" value={variantId} onChange={(event) => setVariantId(event.target.value)}>
          <option value="">{khmer ? "ធម្មតា" : "Standard"} · {formatMoney(product.unitPrice, context.currency, lang)}</option>
          {variants.map((value) => <option key={value.id} value={value.id}>
            {localized(lang, value.name, value.nameKh)} · {formatMoney(value.unitPrice, context.currency, lang)}
          </option>)}
        </select>
      </label>}
      {groups.map((group) => {
        const count = group.options.filter((option) => selected.includes(option.id)).length;
        return <fieldset className="rounded-lg border border-slate-200 bg-white px-4 pb-3" key={group.id}>
          <legend className="px-1 font-semibold">{localized(lang, group.name, group.nameKh)}</legend>
          <p className="my-2 text-sm text-slate-600">
            {khmer ? "ជ្រើសរើស" : "Choose"} {group.minSelections}–{group.maxSelections}
          </p>
          {group.options.map((option) => {
            const checked = selected.includes(option.id);
            return <label key={option.id} className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" checked={checked} disabled={!checked && count >= group.maxSelections}
                onChange={(event) => setSelected((current) => event.target.checked ? [...current, option.id] : current.filter((id) => id !== option.id))} />
              <span>{localized(lang, option.name, option.nameKh)}</span>
              {option.additionalPrice > 0 && <span className="ml-auto">+{formatMoney(option.additionalPrice, context.currency, lang)}</span>}
            </label>;
          })}
        </fieldset>;
      })}
      <label className="grid w-24 gap-1 text-sm font-medium">{khmer ? "ចំនួន" : "Quantity"}
        <Input name="quantity" type="number" min={1} max={50} required defaultValue={editing?.quantity ?? 1} />
      </label>
      <label className="grid gap-1 text-sm font-medium">{khmer ? "សំណើពិសេស" : "Special instructions"}
        <textarea className="min-h-20 rounded-md border border-slate-300 bg-white p-2" maxLength={300} name="instructions"
          defaultValue={editing?.instructions ?? ""} />
      </label>
      {notice && <Alert variant={notice.error ? "destructive" : "success"} role={notice.error ? "alert" : "status"}>{notice.text}</Alert>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={product.soldOut || context.sessionStatus !== "OPEN" || cart.attempt !== null}>
          {editing ? (khmer ? "រក្សាទុក" : "Save item") : (khmer ? "បន្ថែមទៅកន្ត្រក" : "Add to cart")} · {formatMoney(price, context.currency, lang)}
        </Button>
        <Button asChild variant="outline"><Link href={guestHref(guestRoutes.cart, lang)}>{khmer ? "មើលកន្ត្រក" : "View cart"}</Link></Button>
      </div>
    </form>
  </section>;
}
