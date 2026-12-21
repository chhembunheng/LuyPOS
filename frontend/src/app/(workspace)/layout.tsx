import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { can, workspaces } from "@/features/identity/access";
import { requireEmployee } from "@/features/identity/session";
import { SignOut } from "@/features/identity/sign-out";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const employee = await requireEmployee();
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="bg-[#182748] px-5 py-4 text-white lg:sticky lg:top-0 lg:h-dvh">
        <div className="flex items-center justify-between gap-2 lg:block">
          <Link href="/dashboard" aria-label="LuyPOS home">
            <Image src="/luypos-brand.png" alt="LuyPOS" width={84} height={84} priority />
          </Link>
          <div className="mt-1 text-sm font-medium">{employee.username}</div>
        </div>
        <nav className="my-3 flex flex-wrap gap-1 lg:my-8 lg:flex-col" aria-label="Workspace">
          {workspaces.filter(({ permission }) => can(employee, permission)).map(({ href, label }) => (
            <Link key={href} href={href} className="rounded-md px-3 py-2 text-sm text-white hover:bg-white/15">{label}</Link>
          ))}
        </nav>
        <SignOut />
      </aside>
      <main className="min-w-0 p-5 sm:p-8">{children}</main>
    </div>
  );
}
