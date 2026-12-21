import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { posRoute } from "@/features/billing/routes";
import { can, getWorkspaceLinks, workspaceGroups } from "@/features/identity/access";
import { requireEmployee } from "@/features/identity/session";
import { WorkspaceIcon } from "@/features/identity/workspace-icon";

export default async function DashboardPage() {
  const employee = await requireEmployee();
  const available = getWorkspaceLinks(employee).filter(page => page.group);
  const cashier = available.find(page => page.href === posRoute);
  return (
    <section className="space-y-7">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight lg:text-4xl">{can(employee, "dashboard.view") ? "Dashboard" : "Your workspace"}</h1>
        <p className="mt-2 break-words text-sm text-slate-600">Signed in as {employee.username}.</p>
      </div>
      {cashier && <div className="relative isolate flex min-h-36 flex-wrap items-center justify-between gap-5 overflow-hidden rounded-2xl bg-[#182748] px-5 py-6 text-white sm:px-8">
        <div aria-hidden className="pointer-events-none absolute -right-8 -top-28 -z-10 size-80 rotate-[-22deg] rounded-[4rem] border-[42px] border-[#ffbb91]/10" />
        <div>
          <h2 className="text-xl font-semibold sm:text-2xl">{cashier.label}</h2>
          <p className="mt-1 text-sm text-[#d4dbe8]">Take orders, collect payments, and print receipts.</p>
        </div>
        <Button asChild className="bg-[#ffac7a] text-[#182748] hover:bg-[#ffc5a0]">
          <Link href={cashier.href}>Open POS <ArrowRight aria-hidden /></Link>
        </Button>
      </div>}
      {workspaceGroups.map(group => {
        const pages = available.filter(page => page.group === group && page.href !== cashier?.href);
        if (!pages.length) return null;
        return <section key={group} aria-label={group}>
          <h2 className="mb-3 text-base font-semibold">{group}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {pages.map(({ href, label }) => <Card key={href} className="border-[#e9e5df] shadow-none">
              <Link href={href} className="group flex min-h-[68px] items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold hover:bg-[#fff8f3] focus-visible:outline-2 focus-visible:outline-orange-600">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#fff0e5] text-[#9b471b]">
                  <WorkspaceIcon href={href} className="size-4" />
                </span>
                {label}
                <ArrowUpRight aria-hidden className="ml-auto size-4 shrink-0 text-slate-500 group-hover:text-[#9b471b]" />
              </Link>
            </Card>)}
          </div>
        </section>;
      })}
      {!available.length && <Card className="p-5 text-sm text-slate-600">No modules are assigned to your account.</Card>}
    </section>
  );
}
