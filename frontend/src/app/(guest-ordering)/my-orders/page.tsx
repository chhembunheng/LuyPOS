import { GuestOrders } from "@/features/ordering/guest-orders";
import { GuestFrame } from "@/features/ordering/guest-ui";
import { BillScreen } from "@/features/ordering/bill-screen";
import { guestRoutes } from "@/features/ordering/routes";
import { guestLanguage, orderQuery, readGuestOrdering } from "@/features/ordering/server";
import type { OrderingContext, OrderPage, Query, SharedBill } from "@/features/ordering/types";

export default async function MyOrdersPage({ searchParams }: { searchParams: Promise<Query> }) {
  const input = await searchParams;
  const page = orderQuery(input).get("page") ?? "1";
  const [context, orders, bill] = await Promise.all([
    readGuestOrdering<OrderingContext>("ordering"), readGuestOrdering<OrderPage>(`orders?page=${page}`),
    readGuestOrdering<SharedBill>("bill"),
  ]);
  const lang = guestLanguage(context, input.lang);
  return <GuestFrame context={context} lang={lang} page={guestRoutes.orders}>
    <div className="space-y-6"><GuestOrders initial={orders} lang={lang} context={context} /><BillScreen initial={bill} lang={lang} /></div>
  </GuestFrame>;
}
