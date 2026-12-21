import { ArrowRight, ArrowUpRight, ChevronRight, LayoutGrid } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { posRoute } from "@/features/billing/routes";
import { DashboardMetrics } from "@/features/finance/dashboard-metrics";
import { can, getDashboardNavigation } from "@/features/identity/access";
import { requireEmployee } from "@/features/identity/session";
import { WorkspaceIcon, workspaceGroupIcons } from "@/features/identity/workspace-icon";
import { Message } from "@/features/preferences/provider";
import { cn } from "@/lib/utils";

const moduleColors = {
  Service: "bg-accent text-accent-foreground",
  Catalog: "bg-info-surface text-info",
  Inventory: "bg-success-surface text-success",
  Finance: "bg-accent text-accent-foreground",
  Administration: "bg-secondary text-secondary-foreground",
};

export default async function DashboardPage() {
  const employee = await requireEmployee();
  const { featured, shortcuts, groups } = getDashboardNavigation(employee);
  const cashierFeatured = featured?.href === posRoute;

  return (
    <div className="space-y-7 sm:space-y-8">
      <header>
        <h1 className="text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
          <Message text={can(employee, "dashboard.view") ? "Dashboard" : "Your workspace"} />
        </h1>
        <p className="mt-2 text-sm leading-relaxed break-words text-muted-foreground">
          <Message text="Signed in as {name}." values={{ name: employee.username }} />
        </p>
      </header>

      {can(employee, "dashboard.view") && <DashboardMetrics />}

      {featured ? (
        <div className={cn("grid gap-4", shortcuts.length > 0 && "md:grid-cols-[minmax(0,1fr)_minmax(15rem,0.54fr)]")}>
          <section aria-labelledby="dashboard-featured-title"
            className="relative isolate flex min-h-64 items-center overflow-hidden rounded-2xl bg-[#271d18] text-brand-foreground">
            <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-3/4 sm:w-2/3">
              <Image src="/images/restaurant-sign-in.webp" alt="" fill
                sizes="(min-width: 1280px) 48vw, (min-width: 768px) 55vw, 75vw"
                className="object-cover object-[center_43%]" />
              <div className="absolute inset-0 bg-linear-to-r from-[#271d18] via-[#271d18]/75 to-[#271d18]/10 sm:via-[#271d18]/55" />
            </div>
            <div className="w-full px-6 py-6 sm:max-w-md sm:px-8 sm:py-7">
              <span className="mb-4 inline-grid size-10 place-items-center rounded-xl border border-brand-foreground/20 bg-brand-foreground/10 text-brand-accent">
                <WorkspaceIcon href={featured.href} className="size-5" />
              </span>
              <h2 id="dashboard-featured-title" className="text-2xl leading-tight font-semibold tracking-tight sm:text-4xl">
                <Message text={featured.label} />
              </h2>
              {cashierFeatured && (
                <p className="mt-2 max-w-60 text-sm leading-relaxed text-brand-foreground/85">
                  <Message text="Take orders, collect payments, and print receipts." />
                </p>
              )}
              <Button asChild size="lg" className="mt-5 rounded-lg font-semibold focus-visible:ring-brand-accent">
                <Link href={featured.href} aria-describedby="dashboard-featured-title">
                  <Message text={cashierFeatured ? "Open POS" : "Open"} />
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </section>

          {shortcuts.length > 0 && (
            <Card role="region" aria-labelledby="dashboard-shortcuts" className="flex flex-col rounded-2xl border-border px-4 py-4 sm:px-5 sm:py-5">
              <CardHeader className="pb-3">
                <h2 id="dashboard-shortcuts" className="text-base font-semibold"><Message text="Quick access" /></h2>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-center">
                <ul className="divide-y divide-border">
                  {shortcuts.map(({ href, label }) => (
                    <li key={href} className="py-1.5 first:pt-0 last:pb-0">
                      <Link href={href} className="group flex min-h-12 items-center gap-3 rounded-lg px-1.5 py-1.5 pr-2.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
                          <WorkspaceIcon href={href} className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1 leading-snug"><Message text={label} /></span>
                        <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      ) : (
        <Card className="flex items-center gap-3 rounded-2xl border-border p-5 text-sm text-muted-foreground">
          <LayoutGrid aria-hidden="true" className="size-5 shrink-0" />
          <Message text="No modules are assigned to your account." />
        </Card>
      )}

      {groups.length > 0 && (
        <section aria-labelledby="dashboard-modules">
          <h2 id="dashboard-modules" className="mb-3.5 text-lg font-semibold"><Message text="Workspace modules" /></h2>
          <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {groups.map(({ group, links }) => {
              const Icon = workspaceGroupIcons[group];
              const heading = `dashboard-group-${group.toLowerCase()}`;

              return (
                <Card key={group} role="region" aria-labelledby={heading} className="min-w-0 overflow-hidden rounded-2xl border-border">
                  <CardHeader className="flex-row items-center gap-3 space-y-0 border-b px-3.5 py-3.5">
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", moduleColors[group])}>
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                    <h3 id={heading} className="min-w-0 text-sm font-semibold"><Message text={group} /></h3>
                  </CardHeader>
                  <CardContent className="p-2">
                    <ul>
                      {links.map(({ href, label }) => (
                        <li key={href}>
                          <Link href={href} className="flex min-h-10 items-center gap-2.5 rounded-lg px-2 py-2 text-sm leading-snug text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
                            <WorkspaceIcon href={href} className="size-4 shrink-0" />
                            <span className="min-w-0 flex-1"><Message text={label} /></span>
                            <ChevronRight aria-hidden="true" className="size-3.5 shrink-0" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
