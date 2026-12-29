"use client";

import Link from "next/link";
import { translate } from "@/features/preferences/locale";
import { BellRing, BookOpen, ReceiptText, ShoppingBag, Utensils } from "lucide-react";
import { guestHref, guestRoutes, tableQuery, type GuestLocale } from "./routes";
import { useCart } from "./cart-store";

const links = [
  [guestRoutes.menu, "Menu", Utensils],
  [guestRoutes.cart, "Cart", ShoppingBag],
  [guestRoutes.orders, "My orders", BookOpen],
  [guestRoutes.bill, "Table bill", ReceiptText],
  [guestRoutes.service, "Service", BellRing],
] as const;

export function GuestNav({ cartKey, lang, active, tableQr }: { cartKey: string; lang: GuestLocale; active: string; tableQr?: string }) {
  const { cart } = useCart(cartKey);
  const count = cart.items.reduce((total, item) => total + item.quantity, 0);
  return <nav aria-label={translate(lang, "Guest navigation")} className="guest-nav-safe fixed inset-x-0 bottom-0 z-30 px-2 sm:px-5">
    <div className={`mx-auto grid max-w-xl ${tableQr ? "grid-cols-2" : "grid-cols-5"} gap-0.5 rounded-[1.35rem] border bg-card p-1.5 shadow-[0_4px_24px_#24170e26]`}>
      {(tableQr ? links.slice(0, 2) : links).map(([href, title, Icon]) => <Link key={href} href={guestHref(href, lang, tableQuery(tableQr))}
        aria-current={active === href ? "page" : undefined}
        className={`grid min-h-14 min-w-0 content-center justify-items-center gap-1 rounded-2xl px-1 py-1.5 text-center text-[0.6875rem] leading-tight [overflow-wrap:anywhere] sm:text-xs ${active === href ? "bg-accent font-bold text-accent-foreground" : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
        <span className="relative"><Icon size={20} strokeWidth={active === href ? 2.25 : 1.75} aria-hidden="true" />
          {href === guestRoutes.cart && count > 0 && <span className="absolute -right-2.5 -top-2 grid min-h-4 min-w-4 place-items-center rounded-full bg-primary px-0.5 text-[0.625rem] leading-none text-primary-foreground">{count}</span>}
        </span>
        {translate(lang, title)}
      </Link>)}
    </div>
  </nav>;
}
