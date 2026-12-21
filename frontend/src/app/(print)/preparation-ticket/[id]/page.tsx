import { notFound } from "next/navigation";
import { receiptDate } from "@/features/billing/display";
import { billingRead } from "@/features/billing/server";
import { ThermalPrint } from "@/features/billing/thermal-print";
import type { PreparationQueue } from "@/features/fulfillment/types";
import { requirePermission } from "@/features/identity/session";

export default async function PreparationTicket({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ station?: string; queue?: string }>;
}) {
  const { station, queue } = await searchParams;
  if (queue !== "kitchen" && queue !== "bar") notFound();
  await requirePermission(`${queue}.view`);
  const id = Number((await params).id);
  const stationId = Number(station);
  if (!Number.isSafeInteger(id) || !Number.isSafeInteger(stationId) || id < 1 || stationId < 1) notFound();
  const data = await billingRead<PreparationQueue>(`preparation/${queue}`);
  const assigned = data.stations.find(value => value.id === stationId);
  const items = data.items.filter(item => item.orderId === id && item.stationId === stationId);
  if (!assigned || !items.length) notFound();

  return <ThermalPrint>
    <header><h1>{assigned.name} ticket {items[0].number}</h1><p>Table {items[0].tableNumber}</p>
      <p>{receiptDate(items[0].orderedAt)}</p></header>
    <section aria-label="Preparation items">{items.map(item => <div key={item.id} className="thermal-entry">
      <p><strong>{item.quantity} × {item.name}{item.variant && ` · ${item.variant}`}</strong></p>
      {item.nameKh && <p lang="km">{item.nameKh}</p>}
      {!!item.modifiers.length && <p>{item.modifiers.join(" · ")}</p>}
      {item.notes && <p>{item.notes}</p>}
    </div>)}</section>
  </ThermalPrint>;
}

