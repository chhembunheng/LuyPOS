import { requirePermission } from "@/features/identity/session";
import { SettingsForm } from "@/features/restaurant-settings/settings-form";
import type { RestaurantSettings } from "@/features/restaurant-settings/types";
import { pageResponse } from "@/features/errors/server";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";

export default async function SettingsPage() {
  await requirePermission("setting.manage");
  const response = await pageResponse(backendRequest("/api/settings", {}, await getEmployeeToken()));
  const settings: RestaurantSettings = await response.json();
  return <SettingsForm initial={settings} />;
}
