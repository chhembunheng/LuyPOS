"use client";

import Link from "next/link";
import { translate } from "@/features/preferences/locale";
import { BellRing, BookOpen, ReceiptText, ShoppingBag, Utensils } from "lucide-react";
import { guestHref, guestRoutes, type GuestLocale } from "./routes";
import { useCart } from "./cart-store";

const links = [
  [guestRoutes.menu, "Menu", Utensils],
  [guestRoutes.cart, "Cart", ShoppingBag],
  [guestRoutes.orders, "My orders", BookOpen],
  [guestRoutes.bill, "Table bill", ReceiptText],
  [guestRoutes.service, "Service", BellRing],
] as const;

export function GuestNav({ cartKey, lang, active }: { cartKey: string; lang: GuestLocale; active: string }) {
  const { cart } = useCart(cartKey);
  const count = cart.items.reduce((total, item) => total + item.quantity, 0);
  return <nav aria-label={translate(lang, "Guest navigation")}
    className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]">
    <div className="mx-auto grid max-w-2xl grid-cols-5">
      {links.map(([href, title, Icon]) => <Link key={href} href={guestHref(href, lang)}
        aria-current={active === href ? "page" : undefined}
        className={`grid justify-items-center gap-1 px-1 py-3 text-center text-xs font-medium sm:text-sm ${active === href ? "bg-accent text-accent-foreground" : "text-foreground"}`}>
        <span className="relative"><Icon size={18} aria-hidden />
          {href === guestRoutes.cart && count > 0 && <span className="absolute -right-3 -top-1 rounded-full bg-brand px-1 text-[10px] text-white">{count}</span>}
        </span>
        {translate(lang, title)}
      </Link>)}
    </div>
  </nav>;
}
