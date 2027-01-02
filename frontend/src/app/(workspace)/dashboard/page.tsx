import { PageHeader } from "@/components/page-header";
import { DashboardMetrics } from "@/features/finance/dashboard-metrics";
import { can } from "@/features/identity/access";
import { requireEmployee } from "@/features/identity/session";
import { Message } from "@/features/preferences/provider";

export default async function DashboardPage() {
  const employee = await requireEmployee();
  const hasDashboard = can(employee, "dashboard.view");

  return (
    <section className="space-y-6">
      <PageHeader title={<Message text={hasDashboard ? "Dashboard" : "Your workspace"} />} description={<Message text="Welcome back, {name}." values={{ name: employee.username }} />} />
      {hasDashboard ? <DashboardMetrics /> : <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
        <Message text="Choose a page from the sidebar." />
      </p>}
    </section>
  );
}
