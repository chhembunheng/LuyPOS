import { ModifiersScreen } from "@/features/catalog/definition-screens";
import { catalogRoutes } from "@/features/identity/access";
import { catalogQuery, readCatalog } from "@/features/catalog/server";
import type { CatalogPage, QueryParams, ModifierGroup } from "@/features/catalog/types";
import { requirePermission } from "@/features/identity/session";

export default async function ModifiersPage({ searchParams }: { searchParams: Promise<QueryParams> }) {
  const session = await requirePermission("modifier.view");
  const query = catalogQuery(await searchParams);
  const result = await readCatalog<CatalogPage<ModifierGroup>>(catalogRoutes.modifiers.resource, query);
  return <ModifiersScreen session={session} result={result} query={query.toString()} />;
}
