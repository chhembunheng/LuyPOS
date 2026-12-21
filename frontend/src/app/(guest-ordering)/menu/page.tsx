import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GuestFrame, formatMoney, localized } from "@/features/ordering/guest-ui";
import { guestHref, guestRoutes } from "@/features/ordering/routes";
import { guestLanguage, orderQuery, readGuestOrdering } from "@/features/ordering/server";
import type { Menu, Query } from "@/features/ordering/types";

export default async function MenuPage({ searchParams }: { searchParams: Promise<Query> }) {
  const input = await searchParams;
  const query = orderQuery(input);
  const menu = await readGuestOrdering<Menu>(`menu?${query}`);
  const lang = guestLanguage(menu, input.lang);
  const khmer = lang === "km";

  function categoryLink(categoryId?: number) {
    const next = new URLSearchParams(query);
    next.delete("page");
    if (categoryId) next.set("categoryId", String(categoryId));
    else next.delete("categoryId");
    return guestHref(guestRoutes.menu, lang, next);
  }

  function pageLink(page: number) {
    const next = new URLSearchParams(query);
    next.set("page", String(page));
    return guestHref(guestRoutes.menu, lang, next);
  }

  return <GuestFrame context={menu} lang={lang} page={guestRoutes.menu}>
    <h1 className="text-3xl font-semibold">{khmer ? "បញ្ជីមុខម្ហូប" : "Menu"}</h1>
    {menu.sessionStatus === "BILL_REQUESTED" && <p className="mt-3 rounded-md bg-amber-100 p-3 text-sm">
      {khmer ? "តុនេះបានស្នើសុំវិក្កយបត្រ។" : "The bill has been requested for this table."}
    </p>}
    <form action={guestRoutes.menu} className="my-4 flex gap-2">
      <input type="hidden" name="lang" value={lang} />
      {query.has("categoryId") && <input type="hidden" name="categoryId" value={query.get("categoryId")!} />}
      <Input type="search" name="search" aria-label={khmer ? "ស្វែងរកមុខម្ហូប" : "Search menu"} maxLength={100}
        placeholder={khmer ? "ស្វែងរកមុខម្ហូប" : "Search menu"} defaultValue={query.get("search") ?? ""} />
      <Button type="submit" variant="outline">{khmer ? "ស្វែងរក" : "Search"}</Button>
    </form>
    <nav className="sticky top-0 z-10 -mx-4 mb-4 flex gap-2 overflow-x-auto bg-[#f6f5ee] px-4 py-2" aria-label={khmer ? "ប្រភេទ" : "Categories"}>
      <Button asChild size="sm" variant={query.has("categoryId") ? "outline" : "secondary"}>
        <Link href={categoryLink()}>{khmer ? "ទាំងអស់" : "All"}</Link>
      </Button>
      {menu.categories.map((item) => <Button asChild size="sm" key={item.id}
        variant={query.get("categoryId") === String(item.id) ? "secondary" : "outline"}>
        <Link href={categoryLink(item.id)}>{localized(lang, item.name, item.nameKh)}</Link>
      </Button>)}
    </nav>
    <div className="grid gap-3 sm:grid-cols-2">
      {menu.products.map((item) => <Link key={item.id} href={guestHref(`${guestRoutes.menu}/${item.id}`, lang)}
        className="flex min-h-28 gap-3 rounded-xl border border-slate-200 bg-white p-3 hover:border-[#DC8C5A]">
        {item.imageUrl && <Image src={item.imageUrl} alt="" width={90} height={90} unoptimized referrerPolicy="no-referrer"
          className="size-[90px] shrink-0 rounded-md object-cover" />}
        <div className="min-w-0">
          <h2 className="font-semibold">{localized(lang, item.name, item.nameKh)}</h2>
          <p className="line-clamp-2 text-sm text-slate-600">{localized(lang, item.description ?? "", item.descriptionKh)}</p>
          <p className="mt-1 text-sm font-medium">{formatMoney(item.unitPrice, menu.currency, lang)}
            {item.soldOut ? (khmer ? " · អស់ពីស្តុក" : " · Sold out") : ""}</p>
        </div>
      </Link>)}
      {menu.products.length === 0 && <p className="rounded-lg bg-white p-4 text-sm">{khmer ? "រកមិនឃើញមុខម្ហូប។" : "No matching menu items."}</p>}
    </div>
    {(menu.page > 1 || menu.total > menu.page * menu.pageSize) && <nav className="mt-5 flex items-center gap-4 text-sm" aria-label="Menu pages">
      {menu.page > 1 && <Link className="underline" href={pageLink(menu.page - 1)}>{khmer ? "មុន" : "Previous"}</Link>}
      <span>{khmer ? "ទំព័រ" : "Page"} {menu.page}</span>
      {menu.total > menu.page * menu.pageSize && <Link className="underline" href={pageLink(menu.page + 1)}>{khmer ? "បន្ទាប់" : "Next"}</Link>}
    </nav>}
  </GuestFrame>;
}
