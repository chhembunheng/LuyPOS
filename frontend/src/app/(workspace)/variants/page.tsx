import { Message } from "@/features/preferences/provider";
import Form from "next/form";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NameCell } from "@/features/catalog/catalog-fields";
import { VariantsScreen } from "@/features/catalog/definition-screens";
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
      <Link className="mb-4 inline-block text-sm underline" href={route.page}><Message text="Choose a different product" /></Link>
      <VariantsScreen session={session} result={result} productId={id} productName={product.name} query={query.toString()} />
    </>;
  }

  const products = await readCatalog<CatalogPage<VariantProduct>>(`${route.resource}/products`, query);
  function pageLink(page: number) {
    const next = new URLSearchParams(query);
    next.set("page", String(page));
    return `${route.page}?${next}`;
  }

  return <section className="max-w-4xl">
    <h1 className="text-3xl font-semibold"><Message text="Variants" /></h1>
    <p className="mt-2 text-sm text-muted-foreground"><Message text="Choose a product to manage its variants." /></p>
    <Form action={route.page} className="my-5 flex items-end gap-2">
      <label className="grid gap-1 text-sm font-medium"><Message text="Search products" />
        <Input key={query.get("search")} name="search" type="search" maxLength={100} placeholder="Name or SKU" defaultValue={query.get("search") ?? ""} />
      </label>
      <Button type="submit" variant="outline"><Message text="Search" /></Button>
    </Form>
    <ul className="divide-y divide-border rounded-lg border border-border bg-card">
      {products.items.map((product) =>
        <li key={product.id}><Link className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-muted"
          href={`${route.page}?productId=${product.id}`}>
          <span><NameCell {...product} /></span><span className="text-sm">{product.sku}</span>
        </Link></li>)}
      {products.items.length === 0 && <li className="px-4 py-5"><Message text="No matching products." /></li>}
    </ul>
    {(products.page > 1 || products.total > products.page * products.pageSize) &&
      <nav className="mt-4 flex gap-4 text-sm" aria-label="Product pages">
        {products.page > 1 && <Link className="underline" href={pageLink(products.page - 1)}><Message text="Previous" /></Link>}
        <span><Message text="Page" /> {products.page}</span>
        {products.total > products.page * products.pageSize && <Link className="underline" href={pageLink(products.page + 1)}><Message text="Next" /></Link>}
      </nav>}
  </section>;
}
