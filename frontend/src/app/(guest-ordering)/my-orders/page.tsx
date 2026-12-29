import { GuestOrders } from "@/features/ordering/guest-orders";
import { GuestFrame } from "@/features/ordering/guest-ui";
import { guestRoutes } from "@/features/ordering/routes";
import { guestLanguage, orderQuery, readGuestOrdering } from "@/features/ordering/server";
import type { OrderingContext, OrderPage, Query } from "@/features/ordering/types";

export default async function MyOrdersPage({ searchParams }: { searchParams: Promise<Query> }) {
  const input = await searchParams;
  const page = orderQuery(input).get("page") ?? "1";
  const [context, orders] = await Promise.all([
    readGuestOrdering<OrderingContext>("ordering"), readGuestOrdering<OrderPage>(`orders?page=${page}`),
  ]);
  const lang = guestLanguage(context, input.lang);
  return <GuestFrame context={context} lang={lang} page={guestRoutes.orders}>
    <GuestOrders initial={orders} lang={lang} />
  </GuestFrame>;
}
