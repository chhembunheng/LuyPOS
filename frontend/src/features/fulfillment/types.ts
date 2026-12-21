export type QueueName = "kitchen" | "bar";
export type Station = { id: number; name: string; kind: string };
export type QueueItem = { id: number; orderId: number; stationId: number; number: string; tableNumber: string;
  name: string; nameKh: string | null; variant: string | null; quantity: number; status: string; notes: string | null;
  modifiers: string[]; orderedAt: string; preparingAt: string | null; preparationMinutes: number | null };
export type PreparationQueue = { stations: Station[]; items: QueueItem[]; serverTime: string };
export type RequestEntry = { id: number; kind: string; status: string; tableNumber: string; note: string | null;
  createdAt: string; acknowledgedBy: string | null; handledBy: string | null };
export const serviceLabels: Record<string, string> = {
  CALL_WAITER: "Call waiter", WATER: "Water", ICE: "Ice", TISSUE: "Tissues", UTENSILS: "Utensils", BILL: "Bill", OTHER: "Other",
};
export const serviceLabelsKh: Record<string, string> = {
  CALL_WAITER: "ហៅបុគ្គលិក", WATER: "ទឹក", ICE: "ទឹកកក", TISSUE: "ក្រដាសជូត", UTENSILS: "ស្លាបព្រា និងសម", BILL: "វិក្កយបត្រ", OTHER: "ផ្សេងៗ",
};
