export type CatalogItem = { id: number; name: string; nameKh: string | null; isActive: boolean; displayOrder: number };
export type CatalogPage<T> = { items: T[]; page: number; pageSize: number; total: number };
export type Category = CatalogItem & { description: string | null };
export type Station = CatalogItem & { code: string; kind: string };
export type Modifier = CatalogItem & { additionalPrice: number };
export type ModifierGroup = CatalogItem & {
  minSelections: number;
  maxSelections: number;
  isRequired: boolean;
  options: Modifier[];
};
export type Variant = CatalogItem & { productId: number; sku: string; unitPrice: number };
export type VariantProduct = { id: number; name: string; nameKh: string | null; sku: string };
export type CatalogReference = { id: number; name: string; nameKh: string | null };
export type ProductOptions = { categories: CatalogReference[]; stations: CatalogReference[]; modifierGroups: CatalogReference[] };
export type ProductCatalog = {
  categoryId: number | null;
  stationId: number | null;
  nameKh: string | null;
  descriptionKh: string | null;
  imageUrl: string | null;
  productType: string;
  stockTrackingMode: string;
  preparationMinutes: number | null;
  displayOrder: number;
  isFeatured: boolean;
  modifierGroupIds: number[];
};
export type Product = {
  id: number;
  name: string;
  sku: string;
  unitPrice: number;
  costPrice?: number;
  quantityOnHand: number;
  reorderLevel: number;
  description: string | null;
  isActive: boolean;
  catalog: ProductCatalog;
};
export type StationAssignments = {
  employees: { id: number; username: string; enabled: boolean; displayName?: string | null; displayNameEn?: string | null }[];
  employeeIds: number[];
};
export type QueryParams = Record<string, string | string[] | undefined>;
