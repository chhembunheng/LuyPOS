import { translate } from "@/features/preferences/locale";
import { Alert } from "@/components/ui/alert";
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
  const submitted = orders.items.find((item) => String(item.id) === input.submitted);
  return <GuestFrame context={context} lang={lang} page={guestRoutes.orders}>
    {submitted && <Alert variant="success" className="mb-4" role="status">
      {translate(lang, "Order sent")} {submitted.number}
    </Alert>}
    <GuestOrders initial={orders} lang={lang} />
  </GuestFrame>;
}
