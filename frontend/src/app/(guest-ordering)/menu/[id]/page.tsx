import { notFound } from "next/navigation";
import { GuestFrame } from "@/features/ordering/guest-ui";
import { ProductOrderForm } from "@/features/ordering/product-order-form";
import { guestRoutes } from "@/features/ordering/routes";
import { guestLanguage, publicTableQr, readOrderingContext, readOrderingProduct } from "@/features/ordering/server";
import { tableQuery } from "@/features/ordering/routes";
import type { MenuProduct, Query } from "@/features/ordering/types";

export default async function GuestProductPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<Query>;
}) {
  const { id } = await params;
  if (!/^[1-9]\d{0,14}$/.test(id)) notFound();
  const query = await searchParams;
  const token = publicTableQr(query.tableQr);
  const [context, product] = await Promise.all([
    readOrderingContext(token), readOrderingProduct<MenuProduct>(id, token),
  ]);
  const lang = guestLanguage(context, query.lang);
  const editKey = typeof query.edit === "string" && /^[a-f0-9-]{36}$/.test(query.edit) ? query.edit : undefined;
  return <GuestFrame context={context} lang={lang} page={`${guestRoutes.menu}/${id}`} active={guestRoutes.menu} query={tableQuery(token)}>
    <ProductOrderForm context={context} item={product} lang={lang} editKey={editKey} />
  </GuestFrame>;
}
