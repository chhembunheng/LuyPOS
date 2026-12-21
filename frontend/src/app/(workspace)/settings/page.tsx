import { requirePermission } from "@/features/identity/session";
import { SettingsForm } from "@/features/restaurant-settings/settings-form";
import type { RestaurantSettings } from "@/features/restaurant-settings/types";
import { backendRequest, getEmployeeToken } from "@/lib/auth-proxy";

export default async function SettingsPage() {
  await requirePermission("setting.manage");
  const response = await backendRequest("/api/settings", {}, await getEmployeeToken());
  if (!response.ok) throw new Error("Unable to load restaurant settings.");
  const settings: RestaurantSettings = await response.json();
  return <SettingsForm initial={settings} />;
}
