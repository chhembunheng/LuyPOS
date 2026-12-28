import { Message } from "@/features/preferences/provider";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { VariantsScreen } from "@/features/catalog/definition-screens";
import { VariantProductsScreen } from "@/features/catalog/variant-products-screen";
import { ChevronLeft } from "lucide-react";
import { catalogRoutes } from "@/features/identity/access";
import { catalogQuery, readCatalog } from "@/features/catalog/server";
import type { CatalogPage, QueryParams, Variant, VariantProduct } from "@/features/catalog/types";
import { requirePermission } from "@/features/identity/session";

export default async function VariantsPage({ searchParams }: { searchParams: Promise<QueryParams> }) {
  const session = await requirePermission("variant.view");
  const input = await searchParams;
  const query = catalogQuery(input);
  const route = catalogRoutes.variants;
  if (typeof input.productId === "string" && /^[1-9]\d{0,14}$/.test(input.productId)) {
    const id = Number(input.productId);
    const [product, result] = await Promise.all([
      readCatalog<VariantProduct>(`${route.resource}/products/${id}`),
      readCatalog<CatalogPage<Variant>>(`${route.resource}/${id}`, query),
    ]);
    return <>
      <Button asChild variant="outline" size="sm" className="mb-4"><Link href={route.page}><ChevronLeft aria-hidden="true" /><Message text="Choose a different product" /></Link></Button>
      <VariantsScreen key={id} session={session} result={result} productId={id} productName={product.name} query={query.toString()} />
    </>;
  }

  const products = await readCatalog<CatalogPage<VariantProduct>>(`${route.resource}/products`, query);
  return <VariantProductsScreen result={products} search={query.get("search") ?? ""} />;
}
