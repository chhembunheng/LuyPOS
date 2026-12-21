import { ArrowRight, ChevronRight, LayoutGrid, Package, ShieldCheck, Utensils } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { posRoute } from "@/features/billing/routes";
import { can, diningRoutes, getWorkspaceLinks, orderRoute, workspaceGroups } from "@/features/identity/access";
import { requireEmployee } from "@/features/identity/session";
import { WorkspaceIcon } from "@/features/identity/workspace-icon";
import { Message } from "@/features/preferences/provider";

const moduleIcons = {
  Service: Utensils,
  Catalog: LayoutGrid,
  Inventory: Package,
  Administration: ShieldCheck,
};

export default async function DashboardPage() {
  const employee = await requireEmployee();
  const modules = getWorkspaceLinks(employee).filter(page => page.group);
  const featured = [posRoute, diningRoutes.tables.page, orderRoute.page]
    .map(href => modules.find(page => page.href === href))
    .find(Boolean) ?? modules[0];
  const cashierFeatured = featured?.href === posRoute;
  const otherModules = modules.filter(page => page.href !== featured?.href);

  return (
    <section className="space-y-6 sm:space-y-7">
      <header>
        <h1 className="text-3xl leading-tight font-semibold sm:text-4xl">
          <Message text={can(employee, "dashboard.view") ? "Dashboard" : "Your workspace"} />
        </h1>
        <p className="mt-2 break-words text-sm text-muted-foreground">
          <Message text="Signed in as {name}." values={{ name: employee.username }} />
        </p>
      </header>

      {featured && (
        <section aria-labelledby="dashboard-featured-title"
          className="relative isolate flex min-h-48 items-center overflow-hidden rounded-2xl bg-brand text-brand-foreground sm:min-h-56">
          <div className="absolute inset-y-0 right-0 -z-10 hidden w-3/5 sm:block">
            <Image src="/images/restaurant-sign-in.webp" alt="" fill
              sizes="(min-width: 1536px) 52vw, (min-width: 640px) 60vw, 1px"
              className="object-cover object-[58%_46%]" />
            <div aria-hidden="true" className="absolute inset-0 bg-linear-to-r from-brand via-brand/45 to-brand/5" />
          </div>
          <div className="w-full px-6 py-7 sm:max-w-[60%] sm:px-8 sm:py-8">
            <div className="mb-4 inline-flex size-10 items-center justify-center rounded-xl border border-brand-foreground/15 bg-brand-foreground/10 text-brand-accent">
              <WorkspaceIcon href={featured.href} className="size-5" />
            </div>
            <h2 id="dashboard-featured-title" className="text-2xl leading-tight font-semibold sm:text-3xl">
              <Message text={featured.label} />
            </h2>
            {cashierFeatured && (
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-brand-muted">
                <Message text="Take orders, collect payments, and print receipts." />
              </p>
            )}
            <Button asChild className="mt-5 h-10">
              <Link href={featured.href} aria-describedby="dashboard-featured-title">
                <Message text={cashierFeatured ? "Open POS" : "Open"} />
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </section>
      )}

      {otherModules.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {workspaceGroups.map(group => {
            const pages = otherModules.filter(page => page.group === group);
            if (!pages.length) return null;

            const Icon = moduleIcons[group];
            const heading = `dashboard-group-${group.toLowerCase()}`;

            return (
              <Card key={group} role="region" aria-labelledby={heading} className="overflow-hidden rounded-2xl border-border">
                <CardHeader className="flex-row items-center gap-3 space-y-0 border-b border-border px-4 py-3.5 sm:px-5">
                  <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
                    <Icon aria-hidden="true" className="size-4" />
                  </div>
                  <h2 id={heading} className="min-w-0 text-base font-semibold"><Message text={group} /></h2>
                </CardHeader>
                <CardContent className="px-3 py-3 sm:px-4">
                  <ul className="grid gap-2 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2">
                    {pages.map(({ href, label }) => (
                      <li key={href} className="min-w-0">
                        <Link href={href} className="group flex h-full min-h-12 items-center gap-2.5 rounded-lg border border-border/75 bg-background/70 px-2.5 py-2 text-sm font-medium transition-colors hover:border-accent-foreground/25 hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-ring">
                          <WorkspaceIcon href={href} className="size-4 shrink-0 text-muted-foreground group-hover:text-accent-foreground" />
                          <span className="min-w-0 flex-1 leading-snug"><Message text={label} /></span>
                          <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground group-hover:text-accent-foreground" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      {!featured && (
        <Card className="rounded-2xl border-border p-5 text-sm text-muted-foreground">
          <Message text="No modules are assigned to your account." />
        </Card>
      )}
    </section>
  );
}
