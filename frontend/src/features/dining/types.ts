export type DiningPage<T> = { items: T[]; page: number; pageSize: number; total: number };
export type Area = { id: number; name: string; nameKh: string | null; displayOrder: number; isActive: boolean };
export type AreaOption = Pick<Area, "id" | "name" | "nameKh">;
export type TableState = "AVAILABLE" | "OCCUPIED" | "BILL_REQUESTED" | "CLEANING" | "OUT_OF_SERVICE";
export type DiningTable = {
  id: number; number: string; displayName: string; diningAreaId: number; areaName: string;
  seatCapacity: number; isActive: boolean; state: TableState; session: TableSession | null;
};
export type TableSession = {
  id: number; tableId: number; status: "OPEN" | "BILL_REQUESTED" | "CLOSED" | "CANCELLED";
  openedAt: string; expiresAt: string; pinExpiresAt: string; guestCount: number;
};
export type IssuedPin = { session: TableSession; pin: string };
export type QrInfo = { url: string; tableNumber: string; displayName: string };
export type SessionTarget = { tableId: number; number: string; displayName: string; areaName: string; sessionId: number | null };
export type GuestLanding = {
  restaurantNameEn: string; restaurantNameKh: string; logoUrl: string | null; defaultLanguage: string; enabledLanguages?: string[];
  tableNumber: string; displayName: string; areaName: string; areaNameKh: string | null; canJoin: boolean;
};
export type GuestSession = { tableNumber: string; displayName: string; areaName: string; status: "OPEN" | "BILL_REQUESTED"; expiresAt: string };
