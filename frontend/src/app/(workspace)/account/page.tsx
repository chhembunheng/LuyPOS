import { requireEmployee } from "@/features/identity/session";
import { AccountForm } from "@/features/identity/account-form";
import type { AccountProfile } from "@/features/identity/account-routes";
import { pageResponse } from "@/features/errors/server";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";

export default async function AccountPage() {
  await requireEmployee();
  const response = await pageResponse(backendRequest("/api/auth/account", {}, await getEmployeeToken()));
  const profile: AccountProfile = await response.json();
  return <AccountForm initial={profile} />;
}
