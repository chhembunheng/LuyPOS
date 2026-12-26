import { DashboardMetrics } from "@/features/finance/dashboard-metrics";
import { can } from "@/features/identity/access";
import { requireEmployee } from "@/features/identity/session";
import { Message } from "@/features/preferences/provider";

export default async function DashboardPage() {
  const employee = await requireEmployee();
  const hasDashboard = can(employee, "dashboard.view");

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight"><Message text={hasDashboard ? "Dashboard" : "Your workspace"} /></h1>
        <p className="mt-1 text-sm text-muted-foreground"><Message text="Welcome back, {name}." values={{ name: employee.username }} /></p>
      </header>
      {hasDashboard ? <DashboardMetrics /> : <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
        <Message text="Choose a page from the sidebar." />
      </p>}
    </section>
  );
}
