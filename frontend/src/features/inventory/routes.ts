export const inventoryRoutes = {
  stock: "/inventory", movements: "/inventory/movements", suppliers: "/suppliers",
  purchases: "/purchases", newPurchase: "/purchases/new",
} as const;

export const purchasePage = (id: number) => `${inventoryRoutes.purchases}/${id}`;
export const movementPage = (productId?: number) => `${inventoryRoutes.movements}${productId ? `?productId=${productId}` : ""}`;

export function inventoryProxyAllows(path: string, method: string) {
  if (method === "GET") return /^(inventory(\/movements)?|suppliers(\/[1-9]\d*)?|purchases(\/(suppliers|products|[1-9]\d*))?)$/.test(path);
  if (method === "POST") return /^(inventory\/adjustments|suppliers|purchases(\/[1-9]\d*\/(receive|cancel))?)$/.test(path);
  if (method === "PUT") return /^(suppliers|purchases)\/[1-9]\d*$/.test(path);
  return method === "DELETE" && /^suppliers\/[1-9]\d*$/.test(path);
}

