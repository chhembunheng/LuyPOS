"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Message, useMessages, usePreferences } from "@/features/preferences/provider";
import { FieldSelect, SelectOption } from "@/components/field-select";
import axios from "axios";
import { Search, ShoppingBasket, Star } from "lucide-react";
import Image from "next/image";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { localized } from "@/features/ordering/guest-ui";
import type { LineInput, Menu, MenuProduct, Order, Quote } from "@/features/ordering/types";
import { getApiErrorMessage } from "@/lib/api-error";
import { money } from "./display";
import { billingApi, restaurantApi } from "./routes";

type Entry = { line: LineInput; label: string };
const inputClass = "min-h-11 w-full rounded-md border border-input bg-card px-3 py-2";

const favoriteEvent = "luypos:product-favorites";
function subscribeFavorites(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(favoriteEvent, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(favoriteEvent, listener);
  };
}
export function ManualCart({ sessionId, initial, canCreate, canEdit, onSaved, favoriteScope }: {
  favoriteScope: string; sessionId: number; initial: Menu; canCreate: boolean; canEdit: boolean; onSaved: (order: Order) => void;
}) {
  const t = useMessages();
  const { locale } = usePreferences();
  const favoriteKey = `luypos.product-favorites.${favoriteScope}`;
  const snapshot = useSyncExternalStore(subscribeFavorites, () => {
    try { return localStorage.getItem(favoriteKey) ?? "[]"; } catch { return "[]"; }
  }, () => "[]");
  const favorites: number[] = (() => {
    try { const ids = JSON.parse(snapshot); return Array.isArray(ids) ? ids.filter(Number.isSafeInteger).slice(0, 50) : []; }
    catch { return []; }
  })();
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  function toggleFavorite(id: number) {
    const next = favorites.includes(id) ? favorites.filter(x => x !== id) : [...favorites, id].slice(0, 50);
    try {
      localStorage.setItem(favoriteKey, JSON.stringify(next));
      window.dispatchEvent(new Event(favoriteEvent));
      if (onlyFavorites) searchMenu(1, category, true, next);
    } catch { setError(t("Unable to save favorites.")); }
  }
  const [menu, setMenu] = useState(initial);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [product, setProduct] = useState<MenuProduct | null>(null);
  const [cart, setCart] = useState<Entry[]>([]);
  const [replaceOrderId, setReplaceOrderId] = useState<number | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!cart.length || uncertain) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const { data } = await axios.post<Quote>(restaurantApi(billingApi.quote(sessionId)),
          { items: cart.map(x => x.line), replaceOrderId }, { signal: controller.signal });
        if (!controller.signal.aborted) setQuote(data);
      } catch { /* Submit rechecks pricing and displays errors. */ }
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [cart, replaceOrderId, sessionId, uncertain]);

  function edited(entries: Entry[]) {
    setCart(entries);
    setQuote(null);
    setKey("");
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await action(); }
    catch (error) { setError(getApiErrorMessage(error, "The manual order could not be updated.")); }
    finally { setBusy(false); }
  }

  function searchMenu(page = 1, nextCategory = category, favoriteOnly = onlyFavorites, ids = favorites) {
    void run(async () => {
      if (favoriteOnly && ids.length === 0) {
        setMenu(current => ({ ...current, products: [], total: 0, page: 1 }));
        return;
      }
      const params = new URLSearchParams({ page: String(page) });
      if (search) params.set("search", search);
      if (nextCategory) params.set("categoryId", nextCategory);
      if (favoriteOnly) ids.forEach(id => params.append("favoriteIds", String(id)));
      const result = await axios.get<Menu>(restaurantApi(billingApi.menu(sessionId)), { params });
      setMenu(result.data);
    });
  }

  async function openProduct(id: number) {
    await run(async () => {
      const result = await axios.get<MenuProduct>(restaurantApi(billingApi.product(id)));
      const detail = result.data;
      if (!detail.variants.length && !detail.groups.length && !detail.product.soldOut) {
        const existing = cart.findIndex(entry => entry.line.productId === id && !entry.line.variantId &&
          !entry.line.modifierIds.length && !entry.line.instructions && entry.line.quantity < 50);
        if (existing >= 0) edited(cart.map((entry, index) => index === existing ? { ...entry, line: { ...entry.line, quantity: entry.line.quantity + 1 } } : entry));
        else edited([...cart, { line: { productId: id, quantity: 1, variantId: null, modifierIds: [], instructions: null },
          label: localized(locale, detail.product.name, detail.product.nameKh) }]);
      } else setProduct(detail);
    });
  }

  async function submitOrder() {
    if (!cart.length || busy) return;
    await run(async () => {
      const orderQuote = quote ?? (await axios.post<Quote>(restaurantApi(billingApi.quote(sessionId)), {
        items: cart.map(x => x.line), replaceOrderId,
      })).data;
      const orderKey = key || crypto.randomUUID();
      setQuote(orderQuote);
      setKey(orderKey);
      try {
        const result = await axios.post<Order>(restaurantApi(billingApi.order(sessionId)), {
          idempotencyKey: orderKey, quoteVersion: orderQuote.version, items: cart.map(x => x.line), replaceOrderId,
        });
        setUncertain(false);
        edited([]);
        setReplaceOrderId(null);
        onSaved(result.data);
      } catch (failure) {
        const status = axios.isAxiosError(failure) ? failure.response?.status : undefined;
        setUncertain(status === undefined || status >= 500 || status === 408);
        throw failure;
      }
    });
  }

  return <section className="grid items-start gap-4 @min-[48rem]:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)]" aria-label={t("Manual order")}>
    <div className="min-w-0 space-y-3 rounded-xl border bg-card p-4">
      <h3 className="font-semibold"><Message text="Menu" /></h3>
      {error && <Alert variant="destructive" role="alert">{error}</Alert>}
      <form className="flex flex-wrap items-center gap-2" onSubmit={event => { event.preventDefault(); searchMenu(); }}>
        <input className={`${inputClass} min-w-32 flex-1`} aria-label={t("Search menu")} placeholder={t("Search menu")} value={search}
          onChange={event => setSearch(event.target.value)} maxLength={100} />
        <Button disabled={busy} type="submit" variant="outline" className="h-11"><Search aria-hidden="true" /><Message text="Search" /></Button>
      </form>
      <Button type="button" variant={onlyFavorites ? "secondary" : "outline"} disabled={busy}
        onClick={() => { setOnlyFavorites(!onlyFavorites); setCategory(""); searchMenu(1, "", !onlyFavorites); }}>
        <Star className={onlyFavorites ? "fill-current" : ""} /><Message text="Favorite products" /> ({favorites.length})
      </Button>
      {menu.categories.length > 0 && <div className="flex flex-wrap gap-2">
        <Button variant={category === "" ? "secondary" : "outline"} size="sm" type="button" disabled={busy}
          onClick={() => { setCategory(""); searchMenu(1, ""); }}><Message text="All" /></Button>
        {menu.categories.map(item => <Button type="button" key={item.id} disabled={busy} size="sm"
          variant={category === String(item.id) ? "secondary" : "outline"}
          onClick={() => { setCategory(String(item.id)); searchMenu(1, String(item.id)); }}>{localized(locale, item.name, item.nameKh)}</Button>)}
      </div>}
      <Dialog open={product !== null} onOpenChange={open => { if (!open) setProduct(null); }}>
        {product && <DialogContent aria-describedby={undefined} className="max-h-[85dvh] overflow-auto">
          <DialogTitle>{localized(locale, product.product.name, product.product.nameKh)}</DialogTitle>
          <LineEditor key={product.product.id} product={product} currency={menu.currency} onClose={() => setProduct(null)}
            onAdd={line => { edited([...cart, { line, label: localized(locale, product.product.name, product.product.nameKh) }]); setProduct(null); }} />
        </DialogContent>}
      </Dialog>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8.75rem),1fr))] gap-3">
        {menu.products.map(item => <div key={item.id} className="relative"><button className="flex h-full w-full min-h-20 flex-col overflow-hidden rounded-lg border bg-background text-left enabled:hover:border-ring focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-55"
          key={item.id} type="button" onClick={() => void openProduct(item.id)} disabled={busy || uncertain || cart.length >= 30 || (!canCreate && replaceOrderId === null)}>
          {item.imageUrl && <Image src={item.imageUrl} alt="" width={240} height={144} unoptimized
            referrerPolicy="no-referrer" className="aspect-5/3 w-full bg-muted object-cover" />}
          <span className="flex flex-1 flex-col gap-1 p-3">
            <span className="text-sm font-semibold">{localized(locale, item.name, item.nameKh)}</span>
            <span className="mt-auto text-sm text-muted-foreground">{money(item.unitPrice, menu.currency)}</span>
            {item.soldOut && replaceOrderId === null && <span className="text-xs text-warning"><Message text="Check stock" /></span>}
          </span>
        </button><Button size="icon" type="button" variant="outline" className="absolute right-1 top-1 size-8 bg-card"
          aria-label={t(favorites.includes(item.id) ? "Remove favorite product" : "Add favorite product")}
          aria-pressed={favorites.includes(item.id)} disabled={busy || (!favorites.includes(item.id) && favorites.length >= 50)}
          onClick={() => toggleFavorite(item.id)}><Star className={favorites.includes(item.id) ? "fill-amber-400 text-amber-500" : ""} /></Button></div>)}
      </div>
      {!menu.products.length && <p><Message text="No menu products match the selection." /></p>}
      <div className="flex gap-2">
        {menu.page > 1 && <Button disabled={busy} type="button" variant="outline" onClick={() => searchMenu(menu.page - 1)}><Message text="Previous" /></Button>}
        {menu.page * menu.pageSize < menu.total && <Button disabled={busy} type="button" variant="outline" onClick={() => searchMenu(menu.page + 1)}><Message text="Next" /></Button>}
      </div>
    </div>
    <div className="space-y-3 rounded-xl border bg-card p-4 @min-[48rem]:sticky @min-[48rem]:top-24">
      <h3 className="flex items-center gap-2 font-semibold"><ShoppingBasket className="size-4" aria-hidden="true" />
        <Message text={replaceOrderId ? "Edit pending order" : "Cart"} />
      </h3>
      {canEdit && !cart.length && replaceOrderId === null && <details className="rounded-lg border p-2 text-sm">
        <summary className="cursor-pointer font-medium"><Message text="Edit pending order" /></summary>
        <ManualDraftLoader sessionId={sessionId} disabled={busy || uncertain} onLoaded={(id, items) => {
          setReplaceOrderId(id);
          edited(items.map(line => {
            const item = menu.products.find(product => product.id === line.productId);
            return { line, label: item ? localized(locale, item.name, item.nameKh) : t("Product {number}", { number: line.productId }) };
          }));
        }} />
      </details>}
      {!cart.length && <p className="text-sm text-muted-foreground"><Message text="Choose products to build the order." /></p>}
      {cart.map((entry, index) => <div className="grid grid-cols-[1fr_auto] items-center gap-2 border-b pb-2" key={index}>
        <span className="text-sm font-medium">{quote?.items[index]?.name ?? entry.label}</span>
        <div className="flex items-center gap-1">
          <Button type="button" size="icon" variant="outline" disabled={busy || uncertain || entry.line.quantity <= 1}
            aria-label={t("Decrease quantity")} onClick={() => edited(cart.map((item, position) => position === index ? { ...item, line: { ...item.line, quantity: item.line.quantity - 1 } } : item))}>−</Button>
          <span className="w-5 text-center tabular-nums">{entry.line.quantity}</span>
          <Button type="button" size="icon" variant="outline" disabled={busy || uncertain || entry.line.quantity >= 50}
            aria-label={t("Increase quantity")} onClick={() => edited(cart.map((item, position) => position === index ? { ...item, line: { ...item.line, quantity: item.line.quantity + 1 } } : item))}>+</Button>
        </div>
        {quote && <small>{money(quote.items[index].lineTotal, quote.currency)}</small>}
        <button type="button" disabled={busy || uncertain} className="col-start-2 text-sm underline" onClick={() => edited(cart.filter((_, position) => index !== position))}><Message text="Remove" /></button>
        <details className="col-span-2 text-sm text-muted-foreground">
          <summary className="cursor-pointer"><Message text="Preparation notes" /></summary>
          <input className="mt-1 w-full rounded border bg-background p-2" maxLength={300} disabled={busy || uncertain}
            aria-label={t("Preparation notes")} value={entry.line.instructions ?? ""}
            onChange={event => edited(cart.map((item, position) => position === index
              ? { ...item, line: { ...item.line, instructions: event.target.value || null } } : item))} />
        </details>
      </div>)}
      {quote && <p className="flex justify-between gap-2 text-lg font-semibold"><Message text="Total" /> {money(quote.amounts.total, quote.currency)}</p>}
      {uncertain && <p className="text-sm" role="status"><Message text="The result is unknown. Retry the same order to recover it." /></p>}
      <div className="flex flex-wrap gap-2">
        {cart.length > 0 && <Button type="button" className="min-h-12 w-full" disabled={busy} onClick={() => void submitOrder()}>
          <Message text={uncertain ? "Retry order" : replaceOrderId ? "Save replacement" : "Place order"} />
        </Button>}
        {replaceOrderId !== null && !uncertain && <Button type="button" variant="ghost" disabled={busy} onClick={() => { edited([]); setReplaceOrderId(null); }}><Message text="Discard draft" /></Button>}
      </div>
    </div>
  </section>;
}

function ManualDraftLoader({ sessionId, disabled, onLoaded }: {
  sessionId: number; disabled: boolean; onLoaded: (id: number, lines: LineInput[]) => void;
}) {
  const t = useMessages();
  const [target, setTarget] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  return <form className="mt-2 space-y-1" onSubmit={async event => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const id = Number(target.replace(/^#/, ""));
      if (!Number.isSafeInteger(id) || id < 1) {
        setError(t("Enter a valid order number."));
        return;
      }
      const { data } = await axios.get<LineInput[]>(restaurantApi(billingApi.draft(id)), { params: { sessionId } });
      onLoaded(id, data);
      setTarget("");
    } catch (failure) { setError(getApiErrorMessage(failure, t("Only pending manual orders on this table can be edited."))); }
    finally { setLoading(false); }
  }}>
    <div className="flex gap-1">
      <input type="text" className="min-w-0 flex-1 rounded-md border px-2" aria-label={t("Pending manual order number")} placeholder={t("Order number")} maxLength={20}
        value={target} pattern="#?[0-9]+" onChange={event => setTarget(event.target.value)} disabled={disabled} />
      <Button size="sm" variant="outline" type="submit" disabled={disabled || loading || !target}><Message text="Edit" /></Button>
    </div>
    {error && <p className="text-sm text-error" role="alert">{error}</p>}
  </form>;
}

function LineEditor({ product, currency, onClose, onAdd }: {
  product: MenuProduct; currency: string; onClose: () => void; onAdd: (line: LineInput) => void;
}) {
  const { locale } = usePreferences();
  const [variant, setVariant] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [quantity, setQuantity] = useState("1");
  const [notes, setNotes] = useState("");
  const valid = product.groups.every(group => group.options.filter(option => selected.includes(option.id)).length >= group.minSelections);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    onAdd({ productId: product.product.id, variantId: variant ? Number(variant) : null,
      quantity: Number(quantity), modifierIds: selected, instructions: notes.trim() || null });
  };
  return <form className="grid gap-3" onSubmit={submit}>
    {!!product.variants.length && <label className="grid gap-1 text-sm"><Message text="Variant" />
      <FieldSelect value={variant} onValueChange={selectedValue => setVariant(selectedValue)}>
        <SelectOption value=""><Message text="Standard ·" /> {money(product.product.unitPrice, currency)}</SelectOption>
        {product.variants.map(item => <SelectOption key={item.id} value={item.id}>{localized(locale, item.name, item.nameKh)} · {money(item.unitPrice, currency)}</SelectOption>)}
      </FieldSelect>
    </label>}
    {product.groups.map(group => {
      const count = group.options.filter(option => selected.includes(option.id)).length;
      return <fieldset key={group.id}><legend className="mb-1 text-sm font-semibold">{localized(locale, group.name, group.nameKh)} · {group.minSelections}–{group.maxSelections}</legend>
        <div className="flex flex-wrap gap-2">{group.options.map(option => <label key={option.id} className="flex items-center gap-2 rounded-md border px-2 py-1.5 text-sm">
          <Checkbox checked={selected.includes(option.id)} disabled={!selected.includes(option.id) && count >= group.maxSelections}
            onCheckedChange={checkedValue => setSelected((checkedValue === true) ? [...selected, option.id] : selected.filter(id => id !== option.id))} />
          {localized(locale, option.name, option.nameKh)}{option.additionalPrice > 0 && ` · +${money(option.additionalPrice, currency)}`}
        </label>)}</div>
      </fieldset>;
    })}
    <div className="flex items-center gap-3"><Message text="Quantity" />
      <Button type="button" size="icon" variant="outline" disabled={Number(quantity) <= 1} onClick={() => setQuantity(String(Number(quantity) - 1))}>−</Button>
      <span className="min-w-8 text-center">{quantity}</span>
      <Button type="button" size="icon" variant="outline" disabled={Number(quantity) >= 50} onClick={() => setQuantity(String(Number(quantity) + 1))}>+</Button>
    </div>
    <label className="grid gap-1 text-sm"><Message text="Preparation notes" /><input className={inputClass} maxLength={300} value={notes}
      onChange={event => setNotes(event.target.value)} /></label>
    <div className="flex gap-2">
      <Button type="submit" disabled={!valid}><Message text="Add to order" /></Button>
      <Button type="button" variant="outline" onClick={onClose}><Message text="Cancel" /></Button>
    </div>
  </form>;
}

