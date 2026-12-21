import { notFound } from "next/navigation";
import { GuestFrame } from "@/features/ordering/guest-ui";
import { ProductOrderForm } from "@/features/ordering/product-order-form";
import { guestRoutes } from "@/features/ordering/routes";
import { guestLanguage, readGuestOrdering } from "@/features/ordering/server";
import type { MenuProduct, OrderingContext, Query } from "@/features/ordering/types";

export default async function GuestProductPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<Query>;
}) {
  const { id } = await params;
  if (!/^[1-9]\d{0,14}$/.test(id)) notFound();
  const [context, product] = await Promise.all([
    readGuestOrdering<OrderingContext>("ordering"), readGuestOrdering<MenuProduct>(`menu/products/${id}`),
  ]);
  const query = await searchParams;
  const lang = guestLanguage(context, query.lang);
  const editKey = typeof query.edit === "string" && /^[a-f0-9-]{36}$/.test(query.edit) ? query.edit : undefined;
  return <GuestFrame context={context} lang={lang} page={`${guestRoutes.menu}/${id}`} active={guestRoutes.menu}>
    <ProductOrderForm context={context} item={product} lang={lang} editKey={editKey} />
  </GuestFrame>;
}
