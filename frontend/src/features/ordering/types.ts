export type MenuContext = { restaurantNameEn: string; restaurantNameKh: string; logoUrl: string | null;
  defaultLanguage: string; enabledLanguages: string[]; currency: string; tableNumber: string;
};
export type OrderingContext = MenuContext & { cartKey: string; sessionStatus: string; tableQr?: string };
export type Category = { id: number; name: string; nameKh: string | null };
export type MenuItem = Category & {
  description: string | null; descriptionKh: string | null; imageUrl: string | null; unitPrice: number;
  isFeatured: boolean; soldOut: boolean; hasVariants: boolean;
};
export type PublicMenu = MenuContext & { categories: Category[]; products: MenuItem[]; page: number; pageSize: number; total: number };
export type Menu = OrderingContext & PublicMenu;
export type MenuProduct = {
  product: MenuItem;
  variants: (Category & { unitPrice: number })[];
  groups: (Category & { minSelections: number; maxSelections: number; options: (Category & { additionalPrice: number })[] })[];
};
export type LineInput = {
  productId: number; variantId: number | null; quantity: number; modifierIds: number[]; instructions: string | null;
};
export type LineSnapshot = {
  id: number; status: string | null; cancellationReason: string | null;
  name: string; nameKh: string | null; variantName: string | null; variantNameKh: string | null; unitPrice: number;
  chargedUnitPrice: number; quantity: number; lineTotal: number; instructions: string | null;
  modifiers: { name: string; nameKh: string | null; additionalPrice: number }[];
};
export type Amounts = { subtotal: number; tax: number; serviceCharge: number; total: number };
export type Quote = { version: string; currency: string; amounts: Amounts; items: LineSnapshot[] };
export type Order = {
  id: number; number: string; status: string; tableNumber: string; currency: string;
  amounts: Amounts; createdAt: string; rejectionReason: string | null; items: LineSnapshot[]; source?: string;
};
export type OrderPage = { items: Order[]; page: number; pageSize: number; total: number };
export type SharedBill = { tableNumber: string; status: string; currency: string; orderCount: number; amounts: Amounts;
  discount?: number; paid?: number | null; balance?: number | null };
export type Query = Record<string, string | string[] | undefined>;
