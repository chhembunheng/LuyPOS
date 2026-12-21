import { ProductsScreen } from "@/features/catalog/products-screen";
import { catalogRoutes } from "@/features/identity/access";
import { catalogQuery, readCatalog } from "@/features/catalog/server";
import type { CatalogPage, Product, ProductOptions, QueryParams } from "@/features/catalog/types";
import { requirePermission } from "@/features/identity/session";

export default async function ProductsPage({ searchParams }: { searchParams: Promise<QueryParams> }) {
  const session = await requirePermission("product.view");
  const query = catalogQuery(await searchParams);
  const resource = catalogRoutes.products.resource;
  const [result, options] = await Promise.all([
    readCatalog<CatalogPage<Product>>(`${resource}/page`, query),
    readCatalog<ProductOptions>(`${resource}/options`),
  ]);
  return <ProductsScreen session={session} result={result} options={options} query={query.toString()} />;
}
