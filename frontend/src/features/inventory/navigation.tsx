import { Message } from "@/features/preferences/provider";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { can, type EmployeeSession } from "@/features/identity/access";
import { inventoryRoutes } from "./routes";
import type { Page } from "./types";

export const inputClass = "min-h-11 rounded-md border border-input bg-card px-3";
export const cardClass = "overflow-x-auto rounded-lg border border-border bg-card";
export const tableClass = "w-full text-left text-sm [&_th]:whitespace-nowrap [&_th]:p-3 [&_td]:p-3";

export function InventoryNav({ employee, current }: { employee: EmployeeSession; current: string }) {
  const items = [
    { href: inventoryRoutes.stock, label: "Inventory", permission: "inventory.view" },
    { href: inventoryRoutes.movements, label: "Stock history", permission: "inventory.view" },
    { href: inventoryRoutes.suppliers, label: "Suppliers", permission: "supplier.view" },
    { href: inventoryRoutes.purchases, label: "Purchases", permission: "purchase.view" },
  ];
  return <nav className="flex flex-wrap gap-2" aria-label="Stock workspace">
    {items.filter(item => can(employee, item.permission)).map(item => <Button key={item.href} asChild size="sm"
      variant={current === item.href ? "secondary" : "outline"}>
      <Link href={item.href} aria-current={current === item.href ? "page" : undefined}>{item.label}</Link>
    </Button>)}
  </nav>;
}

export function InventoryPager({ path, query, page }: { path: string; query: string; page: Page<unknown> }) {
  function url(number: number) {
    const params = new URLSearchParams(query);
    params.set("page", String(number));
    return `${path}?${params}`;
  }
  return <nav className="flex items-center gap-2" aria-label="Pagination">
    {page.page > 1 && <Button asChild size="sm" variant="outline"><Link href={url(page.page - 1)}><Message text="Previous" /></Link></Button>}
    <span className="text-sm text-muted-foreground"><Message text="Page" /> {page.page} · {page.total} <Message text="records" /></span>
    {page.page * page.pageSize < page.total && <Button asChild size="sm" variant="outline"><Link href={url(page.page + 1)}><Message text="Next" /></Link></Button>}
  </nav>;
}

