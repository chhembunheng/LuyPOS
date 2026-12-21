import Link from "next/link";
import { can, workspaces } from "@/features/identity/access";
import { requireEmployee } from "@/features/identity/session";

export default async function DashboardPage() {
  const employee = await requireEmployee();
  const available = workspaces.filter((page) => page.href !== "/dashboard" && can(employee, page.permission));
  return (
    <section className="max-w-4xl">
      <h1 className="text-3xl font-semibold">{can(employee, "dashboard.view") ? "Dashboard" : "Your workspace"}</h1>
      <p className="mt-2 text-slate-600">Signed in as {employee.username}.</p>
      {available.length > 0 && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {available.map(({ href, label }) => (
            <Link key={href} href={href} className="rounded-lg border border-slate-200 bg-white p-5 font-medium hover:border-[#DC8C5A]">
              {label}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
