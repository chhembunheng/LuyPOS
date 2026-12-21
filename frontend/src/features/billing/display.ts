export const tenderNames: Record<string, string> = {
  CASH_USD: "Cash USD", CASH_KHR: "Cash KHR", KHQR: "Manual KHQR", BANK_TRANSFER: "Bank transfer", OTHER: "Other",
};

export const money = (amount: number, currency: string) =>
  new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "code",
    minimumFractionDigits: currency === "KHR" ? 0 : 2, maximumFractionDigits: currency === "KHR" ? 0 : 2 }).format(amount);

export const readable = (label: string) => label.toLowerCase().replaceAll("_", " ").replace(/^./, value => value.toUpperCase());
export const orderNumber = (id: number) => `#${String(id).padStart(6, "0")}`;

export function receiptDate(value: string, timeZone = "Asia/Phnom_Penh") {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(value));
}

