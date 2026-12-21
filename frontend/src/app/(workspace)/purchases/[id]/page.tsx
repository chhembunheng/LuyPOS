import { notFound } from "next/navigation";
import { requirePermission } from "@/features/identity/session";
import { PurchaseEditor } from "@/features/inventory/purchase-editor";
import { readInventory } from "@/features/inventory/server";
import type { Page, ProductOptions, Purchase, SupplierOption } from "@/features/inventory/types";

export default async function PurchaseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const employee = await requirePermission("purchase.view");
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) notFound();
  const [purchase, suppliers, products] = await Promise.all([
    readInventory<Purchase>(`purchases/${id}`), readInventory<Page<SupplierOption>>("purchases/suppliers"),
    readInventory<ProductOptions>("purchases/products"),
  ]);
  return <PurchaseEditor employee={employee} initial={purchase} initialSuppliers={suppliers.items} initialProducts={products}
    today={purchase.purchaseDate} />;
}

