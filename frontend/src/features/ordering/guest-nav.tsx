"use client";

import Link from "next/link";
import { translate } from "@/features/preferences/locale";
import { BellRing, BookOpen, ShoppingBag, Utensils } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { GuestService } from "@/features/fulfillment/guest-service";
import { guestHref, guestRoutes, tableQuery, type GuestLocale } from "./routes";
import { useCart } from "./cart-store";

const links = [
  [guestRoutes.menu, "Menu", Utensils],
  [guestRoutes.cart, "Cart", ShoppingBag],
  [guestRoutes.orders, "Orders", BookOpen],
] as const;

export function GuestNav({ cartKey, lang, active, tableQr, currency }: { cartKey: string; lang: GuestLocale; active: string; tableQr?: string; currency: string }) {
  const { cart } = useCart(cartKey);
  const count = cart.items.reduce((total, item) => total + item.quantity, 0);
  const amount = cart.items.every(item => item.unitPrice != null) ? cart.items.reduce((sum, item) => sum + (item.unitPrice ?? 0) * item.quantity, 0) : null;
  const current = active === guestRoutes.bill ? guestRoutes.orders : active;
  return <div className="guest-nav-safe fixed inset-x-0 bottom-0 z-30 px-3 sm:px-5">
    <div className="mx-auto mb-2 flex max-w-xl items-center justify-end gap-2">
      {active === guestRoutes.menu && count > 0 && <Button asChild className="min-h-12 flex-1 rounded-xl shadow-md">
        <Link href={guestHref(guestRoutes.cart, lang, tableQuery(tableQr))}><ShoppingBag aria-hidden="true" />{translate(lang, "View cart")} ({count}){amount != null && ` · ${new Intl.NumberFormat(lang, { style: "currency", currency }).format(amount)}`}</Link>
      </Button>}
      <Dialog>
        <DialogTrigger asChild><Button type="button" className="min-h-12 rounded-full shadow-md" aria-label={translate(lang, "Call waiter")}>
          <BellRing aria-hidden="true" /><span>{translate(lang, "Call waiter")}</span>
        </Button></DialogTrigger>
        <DialogContent className="max-h-[80dvh] overflow-auto rounded-2xl">
          <DialogTitle>{translate(lang, "Table service")}</DialogTitle>
          {tableQr ? <p className="text-sm text-muted-foreground">{translate(lang, "Place your first order to use table service.")}</p>
            : <GuestService initial={[]} lang={lang} compact />}
        </DialogContent>
      </Dialog>
    </div>
    <nav aria-label={translate(lang, "Guest navigation")} className="mx-auto grid max-w-xl grid-cols-3 gap-1 rounded-2xl border bg-card p-1.5 shadow-lg">
      {(tableQr ? links.slice(0, 2) : links).map(([href, title, Icon]) => <Link key={href} href={guestHref(href, lang, tableQuery(tableQr))}
        aria-current={current === href ? "page" : undefined}
        className={`grid min-h-14 min-w-0 content-center justify-items-center gap-1 rounded-xl px-1 py-1.5 text-center text-xs leading-tight [overflow-wrap:anywhere] ${current === href ? "bg-accent font-bold text-accent-foreground" : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
        <span className="relative"><Icon size={20} strokeWidth={current === href ? 2.25 : 1.75} aria-hidden="true" />
          {href === guestRoutes.cart && count > 0 && <span className="absolute -right-2.5 -top-2 grid min-h-4 min-w-4 place-items-center rounded-full bg-primary px-0.5 text-[0.625rem] leading-none text-primary-foreground">{count}</span>}
        </span>
        {translate(lang, title)}
      </Link>)}
      {tableQr && <span aria-disabled="true" className="grid min-h-14 content-center justify-items-center gap-1 rounded-xl px-1 text-center text-xs text-muted-foreground opacity-55">
        <BookOpen size={20} aria-hidden="true" />{translate(lang, "Orders")}
      </span>}
    </nav>
  </div>;
}
