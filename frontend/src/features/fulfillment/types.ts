export type QueueName = "kitchen" | "bar";
export type Station = { id: number; name: string; kind: string };
export type QueueItem = { id: number; orderId: number; stationId: number; number: string; tableNumber: string;
  name: string; nameKh: string | null; variant: string | null; quantity: number; status: string; notes: string | null;
  modifiers: string[]; orderedAt: string; preparingAt: string | null; preparationMinutes: number | null };
export type PreparationQueue = { stations: Station[]; items: QueueItem[]; serverTime: string };
export type RequestEntry = { id: number; kind: string; status: string; tableNumber: string; note: string | null;
  createdAt: string; acknowledgedBy: string | null; handledBy: string | null };
export type TicketStatus = "CONFIRMED" | "PREPARING" | "READY";

export function preparationTickets(items: QueueItem[], station: string, now: number) {
  const groups = new Map<string, QueueItem[]>();
  for (const item of items.filter(line => !station || String(line.stationId) === station)) {
    const key = `${item.orderId}/${item.stationId}`;
    const group = groups.get(key) ?? [];
    group.push(item);
    groups.set(key, group);
  }
  return [...groups.entries()].map(([key, lines]) => {
    const first = lines[0];
    const minutes = Math.max(0, Math.floor((now - Date.parse(first.orderedAt)) / 60000));
    const status: TicketStatus = lines.every(line => line.status === "READY") ? "READY" :
      lines.some(line => line.status !== "CONFIRMED") ? "PREPARING" : "CONFIRMED";
    const late = lines.some(line => line.status !== "READY" && minutes >= (line.preparationMinutes ?? 15));
    return { key, first, lines, minutes, status, late };
  }).sort((first, second) => Number(second.late) - Number(first.late) || Date.parse(first.first.orderedAt) - Date.parse(second.first.orderedAt));
}

export const serviceLabels: Record<string, string> = {
  CALL_WAITER: "Call waiter", WATER: "Water", ICE: "Ice", TISSUE: "Tissues", UTENSILS: "Utensils", BILL: "Bill", OTHER: "Other",
};
