"use client";

import Link from "next/link";
import { BellRing, BookOpen, ReceiptText, ShoppingBag, Utensils } from "lucide-react";
import { guestHref, guestRoutes, type GuestLocale } from "./routes";
import { useCart } from "./cart-store";

const links = [
  [guestRoutes.menu, "Menu", "បញ្ជីមុខម្ហូប", Utensils],
  [guestRoutes.cart, "Cart", "កន្ត្រក", ShoppingBag],
  [guestRoutes.orders, "My orders", "ការកុម្ម៉ង់", BookOpen],
  [guestRoutes.bill, "Table bill", "វិក្កយបត្រ", ReceiptText],
  [guestRoutes.service, "Service", "សេវាកម្ម", BellRing],
] as const;

export function GuestNav({ cartKey, lang, active }: { cartKey: string; lang: GuestLocale; active: string }) {
  const { cart } = useCart(cartKey);
  const count = cart.items.reduce((total, item) => total + item.quantity, 0);
  return <nav aria-label={lang === "km" ? "តំណភ្ជាប់សម្រាប់ភ្ញៀវ" : "Guest navigation"}
    className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
    <div className="mx-auto grid max-w-2xl grid-cols-5">
      {links.map(([href, en, km, Icon]) => <Link key={href} href={guestHref(href, lang)}
        aria-current={active === href ? "page" : undefined}
        className={`grid justify-items-center gap-1 px-1 py-3 text-center text-xs font-medium sm:text-sm ${active === href ? "bg-orange-50 text-[#8a4019]" : "text-[#182748]"}`}>
        <span className="relative"><Icon size={18} aria-hidden />
          {href === guestRoutes.cart && count > 0 && <span className="absolute -right-3 -top-1 rounded-full bg-[#182748] px-1 text-[10px] text-white">{count}</span>}
        </span>
        {lang === "km" ? km : en}
      </Link>)}
    </div>
  </nav>;
}
