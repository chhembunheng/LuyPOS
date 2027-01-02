export type InvoiceLine = {
  id: number; orderId: number; name: string; nameKh: string | null; variant: string | null; variantKh: string | null;
  modifiers: string[]; quantity: number; unitPrice: number; subtotal: number; discount: number;
  tax: number; serviceCharge: number; total: number; balance: number;
};
export type Allocation = { itemId: number; amount: number };
export type Refund = {
  id: number; amount: number; tenderAmount: number; cashier: string; reason: string;
  reference: string | null; createdAt: string; allocations: Allocation[];
};
export type Payment = {
  id: number; method: string; status: string; amount: number; tenderCurrency: string; received: number;
  change: number; reference: string | null; cashier: string; createdAt: string;
  refundable: number; allocations: Allocation[]; refunds: Refund[];
};
export type ReceiptBrand = {
  nameEn: string; nameKh: string; logoUrl: string | null; address: string | null; phone: string | null;
  header: string | null; footer: string | null; timeZone: string;
};
export type Invoice = {
  id: number; number: string; sessionId: number; tableNumber: string; currency: string; usdToKhrRate: number;
  brand: ReceiptBrand; cashier: string; createdAt: string; checkedOutAt: string | null;
  subtotal: number; discount: number; discountReason: string | null; tax: number; serviceCharge: number;
  total: number; totalUsd: number; totalKhr: number; netPaid: number; refunded: number; balance: number;
  state: string; items: InvoiceLine[]; payments: Payment[]; paymentMethods: string[]; receiptPaperWidth?: number;
};
export type InvoiceRow = Pick<Invoice, "id" | "number" | "tableNumber" | "currency" | "total" | "balance" | "state" | "createdAt" | "checkedOutAt">;
export type InvoicePage = { items: InvoiceRow[]; page: number; total: number };
export type PaymentResult = { invoice: Invoice; payment: Payment; replayed: boolean };
export type RefundResult = { invoice: Invoice; refund: Refund; replayed: boolean };

