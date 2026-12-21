import { TablesScreen } from "@/features/dining/tables-screen";
import { diningQuery, readDining } from "@/features/dining/server";
import type { AreaOption, DiningPage, DiningTable } from "@/features/dining/types";
import { diningRoutes } from "@/features/identity/access";
import { requirePermission } from "@/features/identity/session";

export default async function TablesPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requirePermission("table.view");
  const query = diningQuery(await searchParams);
  const resource = diningRoutes.tables.resource;
  const [result, areas] = await Promise.all([
    readDining<DiningPage<DiningTable> & { serverTime: string }>(resource, query),
    readDining<AreaOption[]>(`${resource}/areas`),
  ]);
  return <TablesScreen session={session} result={result} areas={areas} query={query.toString()} initialNow={Date.parse(result.serverTime)} />;
}
