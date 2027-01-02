import type { RestaurantSettings } from "./types";

export const sectionFields = {
  general: ["nameEn", "nameKh", "logoUrl", "address", "phone", "email", "openingHours"],
  payment: ["currency", "usdToKhrRate", "paymentMethods"],
  receipt: ["taxPercent", "serviceChargePercent", "receiptHeader", "receiptFooter", "receiptPaperWidth"],
  ordering: ["autoConfirmOrders", "tableSessionTimeoutMinutes"],
  language: ["timeZone", "defaultLanguage", "enabledLanguages"],
} as const satisfies Record<string, readonly (keyof RestaurantSettings)[]>;

export type SettingsSection = keyof typeof sectionFields;

export function mergeSection(base: RestaurantSettings, draft: RestaurantSettings, section: SettingsSection): RestaurantSettings {
  return { ...base, ...Object.fromEntries(sectionFields[section].map(key => [key, draft[key]])) };
}

export function isSectionDirty(saved: RestaurantSettings, draft: RestaurantSettings, section: SettingsSection) {
  return sectionFields[section].some(key => JSON.stringify(saved[key]) !== JSON.stringify(draft[key]));
}

export function parseHours(value: string | null) {
  const match = value?.match(/^([01]\d|2[0-3]):([0-5]\d)\s*[-–]\s*([01]\d|2[0-3]):([0-5]\d)$/);
  return match ? [match[1] + ":" + match[2], match[3] + ":" + match[4]] : null;
}

export const timeoutPresets = [60, 120, 240, 480, 720, 1440];
export const ratePresets = [4000, 4100, 4200];
export const chargePresets = [0, 5, 10, 15];
