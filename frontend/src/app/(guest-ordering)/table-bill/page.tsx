import { BillScreen } from "@/features/ordering/bill-screen";
import { GuestFrame } from "@/features/ordering/guest-ui";
import { guestRoutes } from "@/features/ordering/routes";
import { guestLanguage, readGuestOrdering } from "@/features/ordering/server";
import type { OrderingContext, SharedBill, Query } from "@/features/ordering/types";

export default async function TableBillPage({ searchParams }: { searchParams: Promise<Query> }) {
  const [context, bill] = await Promise.all([
    readGuestOrdering<OrderingContext>("ordering"), readGuestOrdering<SharedBill>("bill"),
  ]);
  const lang = guestLanguage(context, (await searchParams).lang);
  return <GuestFrame context={context} lang={lang} page={guestRoutes.bill}><BillScreen initial={bill} lang={lang} /></GuestFrame>;
}
