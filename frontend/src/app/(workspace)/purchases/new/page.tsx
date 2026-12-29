import { requireEmployee } from "@/features/identity/session";
import { can } from "@/features/identity/access";
import { showPageStatus } from "@/features/errors/server";
import { PurchaseEditor } from "@/features/inventory/purchase-editor";
import { readInventory } from "@/features/inventory/server";
import type { Page, ProductOptions, SupplierOption } from "@/features/inventory/types";

export default async function NewPurchasePage() {
  const employee = await requireEmployee();
  if (!can(employee, "purchase.view") || !can(employee, "purchase.create")) await showPageStatus(403);
  const [suppliers, products] = await Promise.all([
    readInventory<Page<SupplierOption>>("purchases/suppliers"), readInventory<ProductOptions>("purchases/products"),
  ]);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Phnom_Penh", dateStyle: "short" }).format(new Date());
  return <PurchaseEditor employee={employee} initialSuppliers={suppliers.items} initialProducts={products}
    today={today} />;
}

