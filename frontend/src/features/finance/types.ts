export type MoneyMetric = { currency: string; amount: number };
export type Row = (string | number | null)[];
export type Report = { title: string; from: string; to: string; timeZone: string; columns: string[]; rows: Row[]; note: string | null };
export type Dashboard = {
  day: string; orderCount: number; pendingOrders: number; activeTables: number; availableTables: number; lowStock: number | null;
  revenue: MoneyMetric[] | null; expenses: MoneyMetric[] | null; averageOrder: MoneyMetric[] | null;
  grossProfit: MoneyMetric[] | null; netProfit: MoneyMetric[] | null; missingCostLines: number | null;
  bestSellers: Row[] | null; salesTrend: Row[] | null; paymentBreakdown: Row[] | null;
};
export type FinancePage<T> = { items: T[]; page: number; total: number };
export type Expense = { id: number; category: string; businessDay: string; currency: string; amount: number; description: string;
  reference: string | null; employee: string; shiftId: number | null; voidedAt: string | null; voidReason: string | null };
export type Drawer = { currency: string; opening: number; in: number; out: number; sales: number; refunds: number; expenses: number;
  expected: number; actual: number | null; difference: number | null };
export type ShiftRow = { id: number; cashier: string; openedAt: string; closedAt: string | null };
export type CashEntry = { id: number; kind: string; currency: string; amount: number; reason: string | null; createdAt: string;
  paymentId: number | null; refundId: number | null; expenseId: number | null };
export type Shift = ShiftRow & { closingNote: string | null; cash: Drawer[]; entries: CashEntry[] };

