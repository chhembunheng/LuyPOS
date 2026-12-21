"use client";

import { CatalogManager, type CatalogScreenData } from "@/features/catalog/catalog-manager";
import { localFields, NameCell, Names, StatusFields } from "@/features/catalog/catalog-fields";
import { diningRoutes } from "@/features/identity/access";
import type { Area } from "./types";

export function AreasScreen(props: CatalogScreenData<Area>) {
  const route = diningRoutes.areas;
  return <CatalogManager {...props} title={route.label} itemLabel="dining area" path={route.page} resource={route.resource}
    permission={route.permission} headers={["Area", "Display order"]}
    cells={(item) => [<NameCell key="name" {...item} />, item.displayOrder]}
    renderFields={(item) => <><Names item={item} /><StatusFields item={item} /></>}
    toPayload={localFields} />;
}
