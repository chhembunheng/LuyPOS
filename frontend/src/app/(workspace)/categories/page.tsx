import { CategoriesScreen } from "@/features/catalog/definition-screens";
import { catalogRoutes } from "@/features/identity/access";
import { catalogQuery, readCatalog } from "@/features/catalog/server";
import type { CatalogPage, QueryParams, Category } from "@/features/catalog/types";
import { requirePermission } from "@/features/identity/session";

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<QueryParams> }) {
  const session = await requirePermission("category.view");
  const query = catalogQuery(await searchParams);
  const result = await readCatalog<CatalogPage<Category>>(catalogRoutes.categories.resource, query);
  return <CategoriesScreen session={session} result={result} query={query.toString()} />;
}
