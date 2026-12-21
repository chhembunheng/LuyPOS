import { CartScreen } from "@/features/ordering/cart-screen";
import { GuestFrame } from "@/features/ordering/guest-ui";
import { guestRoutes } from "@/features/ordering/routes";
import { guestLanguage, readGuestOrdering } from "@/features/ordering/server";
import type { OrderingContext, Query } from "@/features/ordering/types";

export default async function CartPage({ searchParams }: { searchParams: Promise<Query> }) {
  const context = await readGuestOrdering<OrderingContext>("ordering");
  const lang = guestLanguage(context, (await searchParams).lang);
  return <GuestFrame context={context} lang={lang} page={guestRoutes.cart}>
    <CartScreen context={context} lang={lang} />
  </GuestFrame>;
}
