"use client";

import { languageNames, locales } from "@/features/preferences/locale";
import { Message } from "@/features/preferences/provider";
import { FieldSelect, SelectOption } from "@/components/field-select";
import axios from "axios";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api-error";
import type { RestaurantSettings } from "./types";

const paymentMethods = [
  ["CASH_USD", "Cash (USD)"], ["CASH_KHR", "Cash (KHR)"], ["KHQR", "KHQR"],
  ["BANK_TRANSFER", "Bank transfer"], ["OTHER", "Other"],
];
const languages = locales.map(locale => [locale, languageNames[locale]] as const);
const group = "grid gap-4 rounded-lg border border-border bg-card px-5 pb-5 pt-3 sm:grid-cols-2";
const labelStyle = "grid content-start gap-1 text-sm font-medium";

export function SettingsForm({ initial }: { initial: RestaurantSettings }) {
  const [settings, setSettings] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  function update<Key extends keyof RestaurantSettings>(key: Key, value: RestaurantSettings[Key]) {
    setSettings((prior) => ({ ...prior, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const { data } = await axios.put<RestaurantSettings>("/api/restaurant/settings", settings);
      setSettings(data);
      setFailed(false);
      setMessage("Restaurant settings saved.");
    } catch (error) {
      setFailed(true);
      setMessage(getApiErrorMessage(error, "Unable to save restaurant settings."));
    } finally {
      setBusy(false);
    }
  }

  function textField(key: "nameEn" | "nameKh" | "logoUrl" | "address" | "phone" | "email" | "openingHours" | "receiptHeader" | "receiptFooter" | "timeZone",
    label: string, maxLength: number, type = "text", required = false) {
    return (
      <label className={labelStyle}>
        {label}
        <Input type={type} maxLength={maxLength} required={required} value={settings[key] ?? ""}
          onChange={(event) => update(key, event.target.value || (required ? "" : null))}
          lang={key === "nameKh" ? "km" : undefined} />
      </label>
    );
  }

  function decimalField(key: "usdToKhrRate" | "taxPercent" | "serviceChargePercent" | "tableSessionTimeoutMinutes",
    label: string, min: number, max: number, step: number) {
    return (
      <label className={labelStyle}>
        {label}
        <Input type="number" required min={min} max={max} step={step}
          value={Number.isNaN(settings[key]) ? "" : settings[key]}
          onChange={(event) => update(key, event.target.valueAsNumber)} />
      </label>
    );
  }

  return (
    <section className="max-w-5xl">
      <h1 className="text-3xl font-semibold"><Message text="Restaurant settings" /></h1>
      <form className="mt-6 grid gap-5" onSubmit={submit}>
        <fieldset className={group} disabled={busy}>
          <legend className="px-2 text-lg font-semibold"><Message text="Restaurant details" /></legend>
          {textField("nameEn", "Restaurant name (English)", 160, "text", true)}
          {textField("nameKh", "Restaurant name (Khmer)", 160, "text", true)}
          {textField("logoUrl", "Logo URL (HTTPS)", 1000, "url")}
          {textField("address", "Address", 500)}
          {textField("phone", "Phone", 40, "tel")}
          {textField("email", "Email", 254, "email")}
          {textField("openingHours", "Opening hours", 1000)}
          {textField("timeZone", "Business time zone", 100, "text", true)}
        </fieldset>

        <fieldset className={group} disabled={busy}>
          <legend className="px-2 text-lg font-semibold"><Message text="Billing and receipts" /></legend>
          <label className={labelStyle}><Message text="Default currency" />
            <FieldSelect value={settings.currency}
              onValueChange={selectedValue => update("currency", selectedValue as RestaurantSettings["currency"])}>
              <SelectOption>USD</SelectOption><SelectOption>KHR</SelectOption>
            </FieldSelect>
          </label>
          {decimalField("usdToKhrRate", "Riel per US dollar", 0.0001, 1000000, 0.0001)}
          {decimalField("taxPercent", "Tax (%)", 0, 100, 0.01)}
          {decimalField("serviceChargePercent", "Service charge (%)", 0, 100, 0.01)}
          {textField("receiptHeader", "Receipt header", 1000)}
          {textField("receiptFooter", "Receipt footer", 1000)}
          <fieldset className="sm:col-span-2">
            <legend className="mb-2 text-sm font-medium"><Message text="Payment methods" /></legend>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {paymentMethods.map(([value, label]) => (
                <label key={value} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={settings.paymentMethods.includes(value)}
                    onChange={(event) => update("paymentMethods", event.target.checked
                      ? [...settings.paymentMethods, value] : settings.paymentMethods.filter((item) => item !== value))} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        </fieldset>

        <fieldset className={group} disabled={busy}>
          <legend className="px-2 text-lg font-semibold"><Message text="Ordering and languages" /></legend>
          {decimalField("tableSessionTimeoutMinutes", "Table session timeout (minutes)", 15, 1440, 1)}
          <label className="flex items-center gap-2 self-end pb-3 text-sm">
            <input type="checkbox" checked={settings.autoConfirmOrders}
              onChange={(event) => update("autoConfirmOrders", event.target.checked)} />
            <Message text="Automatically confirm customer orders" />
          </label>
          <fieldset>
            <legend className="mb-2 text-sm font-medium"><Message text="Enabled languages" /></legend>
            <div className="flex gap-4">
              {languages.map(([value, label]) => (
                <label key={value} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={settings.enabledLanguages.includes(value)}
                    disabled={settings.defaultLanguage === value} onChange={(event) => update("enabledLanguages",
                      event.target.checked ? [...settings.enabledLanguages, value]
                        : settings.enabledLanguages.filter((item) => item !== value))} />
                  <span lang={value}>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className={labelStyle}><Message text="Default language" />
            <FieldSelect value={settings.defaultLanguage}
              onValueChange={selectedValue => update("defaultLanguage", selectedValue)}>
              {languages.filter(([value]) => settings.enabledLanguages.includes(value)).map(([value, label]) => (
                <SelectOption key={value} value={value} lang={value}>{label}</SelectOption>
              ))}
            </FieldSelect>
          </label>
        </fieldset>
        {message && <Alert variant={failed ? "destructive" : "success"} role={failed ? "alert" : "status"}>{message}</Alert>}
        <div><Button type="submit" disabled={busy}><Message text={busy ? "Saving…" : "Save settings"} /></Button></div>
      </form>
    </section>
  );
}
