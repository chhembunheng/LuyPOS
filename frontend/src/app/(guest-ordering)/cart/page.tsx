import { CartScreen } from "@/features/ordering/cart-screen";
import { GuestFrame } from "@/features/ordering/guest-ui";
import { guestRoutes } from "@/features/ordering/routes";
import { guestLanguage, publicTableQr, readOrderingContext } from "@/features/ordering/server";
import { tableQuery } from "@/features/ordering/routes";
import type { Query } from "@/features/ordering/types";

export default async function CartPage({ searchParams }: { searchParams: Promise<Query> }) {
  const input = await searchParams;
  const token = publicTableQr(input.tableQr);
  const context = await readOrderingContext(token);
  const lang = guestLanguage(context, input.lang);
  return <GuestFrame context={context} lang={lang} page={guestRoutes.cart} query={tableQuery(token)}>
    <CartScreen context={context} lang={lang} />
  </GuestFrame>;
}
