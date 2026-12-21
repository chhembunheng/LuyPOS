export type Page<T> = { items: T[]; page: number; pageSize: number; total: number };

export type StockRow = {
  id: number; sku: string; name: string; nameKh: string | null; isActive: boolean; quantityOnHand: number;
  reorderLevel: number; reserved: number; available: number; lowStock: boolean; unitCost: number | null; value: number | null;
};

export type StockPage = Page<StockRow> & {
  lowStockCount: number; currency: string; trackedValue: number | null; uncostedCount: number | null;
};

export type Movement = {
  id: number; productId: number; sku: string; productName: string; kind: string; quantityChange: number;
  balanceAfter: number; reason: string | null; orderId: number | null; orderItemId: number | null;
  purchaseId: number | null; employeeId: number | null; employee: string | null; createdAt: string;
};

export type Supplier = {
  id: number; code: string; name: string; contact: string | null; email: string | null;
  phone: string | null; address: string | null; isActive: boolean;
};

export type PurchaseHeader = {
  id: number; number: string; supplierId: number; supplierName: string; reference: string | null;
  purchaseDate: string; status: "DRAFT" | "RECEIVED" | "CANCELLED"; currency: string; total: number; receivedAt: string | null;
};

export type PurchaseLine = { id: number; productId: number; sku: string; productName: string; quantity: number; unitCost: number; total: number };
export type Purchase = PurchaseHeader & {
  supplierCode: string; notes: string | null; revision: number; createdAt: string | null; createdByUserId: number;
  receivedByUserId: number | null; cancelledByUserId: number | null; cancelledAt: string | null;
  cancellationReason: string | null; items: PurchaseLine[];
};
export type SupplierOption = Pick<Supplier, "id" | "code" | "name">;
export type ProductOption = { id: number; sku: string; name: string };
export type ProductOptions = Page<ProductOption> & { currency: string };

