"use client";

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
    <h1 className="mb-4 text-3xl font-semibold">{lang === "km" ? "ការកុម្ម៉ង់របស់ខ្ញុំ" : "My orders"}</h1>
    <OrderCards orders={data.items} lang={lang} />
    {(data.page > 1 || data.total > data.pageSize * data.page) &&
      <nav className="mt-5 flex items-center gap-4 text-sm" aria-label="Order pages">
        {data.page > 1 && <Link className="underline" href={pageLink(data.page - 1)}>{lang === "km" ? "មុន" : "Previous"}</Link>}
        <span>{lang === "km" ? "ទំព័រ" : "Page"} {data.page}</span>
        {data.total > data.pageSize * data.page && <Link className="underline" href={pageLink(data.page + 1)}>{lang === "km" ? "បន្ទាប់" : "Next"}</Link>}
      </nav>}
  </section>;
}
