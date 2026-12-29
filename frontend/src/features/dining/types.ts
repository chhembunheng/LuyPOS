export type DiningPage<T> = { items: T[]; page: number; pageSize: number; total: number };
export type Area = { id: number; name: string; nameKh: string | null; displayOrder: number; isActive: boolean };
export type AreaOption = Pick<Area, "id" | "name" | "nameKh">;
export type TableState = "AVAILABLE" | "OCCUPIED" | "BILL_REQUESTED" | "CLEANING" | "OUT_OF_SERVICE";
export type DiningTable = {
  id: number; number: string; displayName: string; diningAreaId: number; areaName: string;
  seatCapacity: number; isActive: boolean; state: TableState; session: SessionResponse | null;
};
export type SessionResponse = {
  id: number; tableId: number | null; status: "OPEN" | "BILL_REQUESTED" | "CLOSED" | "CANCELLED";
  openedAt: string; expiresAt: string; guestCount: number;
};
export type TakeawaySession = { number: string; session: SessionResponse };
export type QrInfo = { url: string; tableNumber: string; displayName: string };
export type SessionTarget = { tableId: number; number: string; displayName: string; areaName: string; sessionId: number | null };
export type GuestSession = { tableNumber: string; displayName: string; areaName: string; status: "OPEN" | "BILL_REQUESTED"; expiresAt: string };
