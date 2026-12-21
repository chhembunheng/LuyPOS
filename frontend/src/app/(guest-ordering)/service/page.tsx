import { GuestService } from "@/features/fulfillment/guest-service";
import type { RequestEntry } from "@/features/fulfillment/types";
import { GuestFrame } from "@/features/ordering/guest-ui";
import { guestRoutes } from "@/features/ordering/routes";
import { guestLanguage, readGuestOrdering } from "@/features/ordering/server";
import type { OrderingContext, Query } from "@/features/ordering/types";

export default async function ServicePage({ searchParams }: { searchParams: Promise<Query> }) {
  const [context, requests] = await Promise.all([
    readGuestOrdering<OrderingContext>("ordering"), readGuestOrdering<RequestEntry[]>("service-requests"),
  ]);
  const lang = guestLanguage(context, (await searchParams).lang);
  return <GuestFrame context={context} lang={lang} page={guestRoutes.service}><GuestService initial={requests} lang={lang} /></GuestFrame>;
}
