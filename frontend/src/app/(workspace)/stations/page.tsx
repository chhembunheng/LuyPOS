import { StationsScreen } from "@/features/catalog/definition-screens";
import { catalogRoutes } from "@/features/identity/access";
import { catalogQuery, readCatalog } from "@/features/catalog/server";
import type { CatalogPage, QueryParams, Station } from "@/features/catalog/types";
import { requirePermission } from "@/features/identity/session";

export default async function StationsPage({ searchParams }: { searchParams: Promise<QueryParams> }) {
  const session = await requirePermission("station.view");
  const query = catalogQuery(await searchParams);
  const result = await readCatalog<CatalogPage<Station>>(catalogRoutes.stations.resource, query);
  return <StationsScreen session={session} result={result} query={query.toString()} />;
}
