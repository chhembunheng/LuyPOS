"use client";

import { translate } from "@/features/preferences/locale";
import Link from "next/link";
import { OrderCards } from "./order-cards";
import { guestHref, guestRoutes, type GuestLocale } from "./routes";
import type { OrderPage } from "./types";
import { useGuestData } from "./use-guest-data";

export function GuestOrders({ initial, lang }: { initial: OrderPage; lang: GuestLocale }) {
  const { data } = useGuestData(`/api/guest/orders?page=${initial.page}`, initial);
  function pageLink(page: number) {
    return guestHref(guestRoutes.orders, lang, new URLSearchParams({ page: String(page) }));
  }
  return <section>
    <div className="mb-4 flex items-center justify-between"><h1 className="text-2xl font-semibold">{translate(lang, "My orders")}</h1>
      <a className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground" href="#table-bill">{translate(lang, "View bill")}</a></div>
    <OrderCards orders={data.items} lang={lang} />
    {(data.page > 1 || data.total > data.pageSize * data.page) &&
      <nav className="mt-5 flex items-center gap-4 text-sm" aria-label={translate(lang, "Order pages")}>
        {data.page > 1 && <Link className="underline" href={pageLink(data.page - 1)}>{translate(lang, "Previous")}</Link>}
        <span>{translate(lang, "Page")} {data.page}</span>
        {data.total > data.pageSize * data.page && <Link className="underline" href={pageLink(data.page + 1)}>{translate(lang, "Next")}</Link>}
      </nav>}
  </section>;
}
