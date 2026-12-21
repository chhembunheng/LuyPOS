import { AreasScreen } from "@/features/dining/areas-screen";
import { diningQuery, readDining } from "@/features/dining/server";
import type { Area, DiningPage } from "@/features/dining/types";
import { diningRoutes } from "@/features/identity/access";
import { requirePermission } from "@/features/identity/session";

export default async function DiningAreasPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requirePermission("area.view");
  const query = diningQuery(await searchParams);
  const result = await readDining<DiningPage<Area>>(diningRoutes.areas.resource, query);
  return <AreasScreen session={session} result={result} query={query.toString()} />;
}
