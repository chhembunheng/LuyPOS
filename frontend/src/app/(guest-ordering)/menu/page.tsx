import { translate } from "@/features/preferences/locale";
import { notFound } from "next/navigation";
import { qrTokenPattern } from "@/features/dining/routes";
import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, QrCode, ReceiptText, Search, Utensils } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GuestFrame, ProductPhotoCredits, formatMoney, localized, restaurantCover } from "@/features/ordering/guest-ui";
import { guestHref, guestRoutes } from "@/features/ordering/routes";
import { guestLanguage, orderQuery, readGuestOrdering, readPublicMenu, readOrderingContext } from "@/features/ordering/server";
import type { Menu, Query } from "@/features/ordering/types";
import { QuickAdd } from "@/features/ordering/quick-add";

export default async function MenuPage({ searchParams }: { searchParams: Promise<Query> }) {
  const input = await searchParams;
  const query = orderQuery(input);
  const tableQr = input.tableQr;
  if (tableQr !== undefined && (typeof tableQr !== "string" || !qrTokenPattern.test(tableQr))) notFound();
  const menu: Menu = tableQr ? { ...await readPublicMenu(tableQr, query), ...await readOrderingContext(tableQr) }
    : await readGuestOrdering<Menu>(`menu?${query}`);
  if (tableQr) query.set("tableQr", tableQr);
  const lang = guestLanguage(menu, input.lang);
  const category = menu.categories.find(item => String(item.id) === query.get("categoryId"));
  const search = query.get("search") ?? "";
  const billRequested = "sessionStatus" in menu && menu.sessionStatus === "BILL_REQUESTED";
  const showCover = !search && !query.has("categoryId") && menu.page === 1;
  const t = (message: string) => translate(lang, message);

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

  const resetQuery = new URLSearchParams();
  if (tableQr) resetQuery.set("tableQr", tableQr);

  return <GuestFrame context={menu} lang={lang} page={guestRoutes.menu} query={query}>
    {showCover ? <div className="relative isolate flex min-h-24 items-end overflow-hidden rounded-2xl bg-[var(--guest-hero)] sm:min-h-32 sm:items-center">
      <Image src={restaurantCover} alt="" fill preload unoptimized sizes="(min-width: 1152px) 1088px, 100vw"
        className="pointer-events-none -z-20 object-cover object-[50%_35%] sm:object-[50%_43%]" />
      <div className="guest-cover-shade pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
      <div className="p-6 text-[#fff5e8] sm:p-10 lg:p-12">
        <span aria-hidden="true" className="mb-3 block h-0.75 w-9 rounded-full bg-[#ffae7b]" />
        <h1 className="text-2xl font-semibold leading-tight sm:text-3xl">{t("Menu")}</h1>
      </div>
    </div> : <h1 className="text-2xl font-semibold">{t("Menu")}</h1>}

    {(billRequested || menu.sessionStatus !== "OPEN") && <div role="status"
      className="mt-4 flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 text-sm text-muted-foreground">
      {tableQr ? <QrCode className="size-5 shrink-0 text-accent-foreground" aria-hidden="true" />
        : <ReceiptText className="size-5 shrink-0 text-accent-foreground" aria-hidden="true" />}
      <p>{t(billRequested ? "The bill has been requested for this table." : "This table is no longer accepting orders.")}</p>
    </div>}

    <Form action={guestRoutes.menu} role="search" className="my-4 flex items-center gap-2 rounded-2xl border bg-card p-1.5 sm:my-5 sm:max-w-lg">
      <input type="hidden" name="lang" value={lang} />
      {tableQr && <input type="hidden" name="tableQr" value={tableQr} />}
      {query.has("categoryId") && <input type="hidden" name="categoryId" value={query.get("categoryId")!} />}
      <Search className="ml-2 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <Input key={search} type="search" name="search" aria-label={t("Search menu")} maxLength={100}
        placeholder={t("Search menu")} defaultValue={search}
        className="h-11 min-w-0 border-0 bg-transparent px-1 text-base shadow-none focus-visible:ring-0" />
      <Button type="submit" className="h-11 shrink-0 rounded-xl px-4">{t("Search")}</Button>
    </Form>

    {menu.categories.length > 0 && <nav className="sticky top-0 z-10 -mx-4 border-b bg-background px-4 sm:-mx-0 sm:px-0" aria-label={t("Categories")}>
      <div className="flex gap-2 overflow-x-auto px-1 pt-2 pb-3">
        {[{ id: undefined, label: t("All") }, ...menu.categories.map(item => ({ id: item.id, label: localized(lang, item.name, item.nameKh) }))]
          .map(({ id, label }) => {
            const current = id === category?.id;
            return <Link key={id ?? "all"} href={categoryLink(id)} aria-current={current ? "page" : undefined}
              className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold ${current
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground transition-colors hover:border-primary hover:text-foreground"}`}>{label}</Link>;
          })}
      </div>
    </nav>}

    <section className="mt-5 sm:mt-7" aria-labelledby="menu-items-title">
      <h2 id="menu-items-title" className="mb-3 text-xl font-semibold">
        {search ? t("Search results") : category ? localized(lang, category.name, category.nameKh) : t("Browse menu")}
      </h2>
      {menu.products.length === 0 ? <div className="rounded-3xl border bg-card p-6 text-center sm:p-10">
        <Search className="mx-auto mb-3 size-7 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">{t("No matching menu items.")}</p>
        {(search || query.has("categoryId")) && <Button variant="outline" asChild className="mt-4 rounded-xl">
          <Link href={guestHref(guestRoutes.menu, lang, resetQuery)}>{t("Browse menu")}</Link>
        </Button>}
      </div> : <div className="grid grid-cols-2 gap-2.5 min-[360px]:gap-3 sm:gap-5 lg:grid-cols-3">
        {menu.products.map(item => {
          const card = "group flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-sm sm:rounded-3xl";
          const name = localized(lang, item.name, item.nameKh);
          const description = localized(lang, item.description ?? "", item.descriptionKh);
          const content = <>
            <div className="relative grid aspect-[4/3] place-items-center overflow-hidden bg-muted text-accent-foreground sm:aspect-[16/10]">
              {item.imageUrl ? <Image src={item.imageUrl} alt="" fill unoptimized referrerPolicy="no-referrer"
                sizes="(min-width: 1152px) 350px, (min-width: 1024px) 33vw, 50vw"
                className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105" />
                : <Utensils className="size-7 opacity-50" aria-hidden="true" />}
              {(item.soldOut || item.isFeatured) && <span className={`absolute left-2 top-2 max-w-[calc(100%-1rem)] rounded-full px-2 py-1 text-[0.6875rem] font-bold sm:left-3 sm:top-3 sm:px-3 sm:text-xs ${item.soldOut
                ? "bg-card text-muted-foreground" : "bg-accent text-accent-foreground"}`}>
                {t(item.soldOut ? "Sold out" : "Featured")}
              </span>}
            </div>
            <div className="flex flex-1 flex-col p-3 sm:p-4">
              <h3 className="text-sm font-bold leading-snug [overflow-wrap:anywhere] sm:text-lg">{name}</h3>
              {description && <p className={`mt-1 text-xs leading-relaxed text-muted-foreground [overflow-wrap:anywhere] sm:text-sm ${tableQr ? "" : "line-clamp-2"}`}>{description}</p>}
              <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                <span className="text-sm font-bold tabular-nums text-accent-foreground sm:text-base">{formatMoney(item.unitPrice, menu.currency, lang)}</span>
                {<span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground sm:size-9" aria-hidden="true">
                  <ArrowRight className="size-4" />
                </span>}
              </div>
            </div>
          </>;
          return <article key={item.id} className={card}>
            <Link href={guestHref(`${guestRoutes.menu}/${item.id}`, lang, resetQuery)} className="flex flex-1 flex-col">{content}</Link>
            <div className="px-3 pb-3 sm:px-4"><QuickAdd item={item} context={{ cartKey: menu.cartKey, sessionStatus: menu.sessionStatus, tableQr: menu.tableQr }} lang={lang} /></div>
          </article>;
        })}
      </div>}
    </section>
    {(menu.page > 1 || menu.total > menu.page * menu.pageSize) &&
      <nav className="mt-6 flex items-center justify-center gap-4 text-sm" aria-label={t("Menu pages")}>
        {menu.page > 1 && <Button asChild variant="outline" className="min-h-11 rounded-xl">
          <Link href={pageLink(menu.page - 1)}><ChevronLeft aria-hidden="true" />{t("Previous")}</Link>
        </Button>}
        <span className="text-muted-foreground">{t("Page")} {menu.page}</span>
        {menu.total > menu.page * menu.pageSize && <Button asChild variant="outline" className="min-h-11 rounded-xl">
          <Link href={pageLink(menu.page + 1)}>{t("Next")}<ChevronRight aria-hidden="true" /></Link>
        </Button>}
      </nav>}
    <ProductPhotoCredits images={menu.products.map(item => item.imageUrl)} lang={lang} />
  </GuestFrame>;
}
