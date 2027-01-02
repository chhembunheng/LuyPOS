"use client";

import { PageHeader } from "@/components/page-header";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { languageNames, locales } from "@/features/preferences/locale";
import { Message, useMessages } from "@/features/preferences/provider";
import { FieldSelect, SelectOption } from "@/components/field-select";
import axios from "axios";
import Image from "next/image";
import { Building2, CreditCard, Languages, ReceiptText, Utensils, Save, RotateCcw, Check, Clock } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api-error";
import type { RestaurantSettings } from "./types";
import { chargePresets, isSectionDirty, mergeSection, parseHours, ratePresets, timeoutPresets, type SettingsSection } from "./settings-options";

const sections = [
  { id: "general", label: "General", icon: Building2 },
  { id: "payment", label: "Currency & payment", icon: CreditCard },
  { id: "receipt", label: "Tax & receipt", icon: ReceiptText },
  { id: "ordering", label: "Ordering", icon: Utensils },
  { id: "language", label: "Language & display", icon: Languages },
] as const;
const paymentMethods = [
  ["CASH_USD", "Cash (USD)"], ["CASH_KHR", "Cash (KHR)"], ["KHQR", "KHQR"],
  ["BANK_TRANSFER", "Bank transfer"], ["OTHER", "Other"],
];
const languages = locales.map(locale => [locale, languageNames[locale]] as const);
const labelStyle = "grid content-start gap-2 text-sm font-medium";
const grid = "grid gap-5 sm:grid-cols-2";

function Card({ title, children }: { title: string; children: ReactNode }) {
  return <div className="rounded-xl border bg-card p-5 sm:p-6">
    <h2 className="mb-5 text-base font-semibold"><Message text={title} /></h2>
    {children}
  </div>;
}

function Choices({ values, value, onChange, suffix = "" }: {
  values: number[]; value: number; onChange: (value: number) => void; suffix?: string;
}) {
  const [custom, setCustom] = useState(!values.includes(value));
  return <div className="space-y-3">
    <div className="flex flex-wrap gap-2">
      {values.map(option => <Button key={option} type="button" variant={!custom && value === option ? "default" : "outline"}
        aria-pressed={!custom && value === option} onClick={() => { setCustom(false); onChange(option); }}>{option}{suffix}</Button>)}
      <Button type="button" variant={custom ? "default" : "outline"} aria-pressed={custom} onClick={() => setCustom(true)}><Message text="Custom" /></Button>
    </div>
    {custom && <Input aria-label={suffix === "%" ? "Percent" : "Exchange rate"} type="number" required min={suffix === "%" ? 0 : 0.0001}
      max={suffix === "%" ? 100 : 1000000} step={suffix === "%" ? 0.01 : 0.0001} value={Number.isNaN(value) ? "" : value}
      onChange={event => onChange(event.target.valueAsNumber)} />}
  </div>;
}

function Hours({ value, onChange }: { value: string | null; onChange: (value: string | null) => void }) {
  const t = useMessages();
  const [custom, setCustom] = useState(Boolean(value && value !== "24 hours" && !parseHours(value)));
  const hours = parseHours(value) ?? ["08:00", "22:00"];
  return <div className="space-y-3">
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant={!custom && value !== "24 hours" ? "default" : "outline"} onClick={() => { setCustom(false); onChange(hours.join(" – ")); }}><Clock /><Message text="Daily hours" /></Button>
      <Button type="button" variant={!custom && value === "24 hours" ? "default" : "outline"} onClick={() => { setCustom(false); onChange("24 hours"); }}><Message text="Open 24 hours" /></Button>
      <Button type="button" variant={custom ? "default" : "outline"} onClick={() => setCustom(true)}><Message text="Custom" /></Button>
      <Button type="button" variant="ghost" onClick={() => { setCustom(false); onChange(null); }}><Message text="Clear" /></Button>
    </div>
    {custom ? <Input aria-label={t("Opening hours")} maxLength={1000} value={value ?? ""} onChange={event => onChange(event.target.value || null)} /> :
      value !== "24 hours" && <div className="grid grid-cols-2 gap-3">
        {hours.map((hour, index) => <label key={index} className={labelStyle}><Message text={index === 0 ? "Opens at" : "Closes at"} />
          <Input type="time" required={Boolean(value)} value={value ? hour : ""} onChange={event => {
            if (!event.target.value) { onChange(null); return; }
            const next = [...hours]; next[index] = event.target.value; onChange(next.join(" – "));
          }} /></label>)}
      </div>}
  </div>;
}

export function SettingsForm({ initial }: { initial: RestaurantSettings }) {
  const t = useMessages();
  const [saved, setSaved] = useState(initial);
  const [settings, setSettings] = useState(initial);
  const [section, setSection] = useState<SettingsSection>("general");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [zoneSearch, setZoneSearch] = useState("");
  const [customTimeout, setCustomTimeout] = useState(!timeoutPresets.includes(initial.tableSessionTimeoutMinutes));
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [revision, setRevision] = useState(0);
  const dirty = isSectionDirty(saved, settings, section) || (section === "general" && logoFile !== null);
  const zones = [...new Set(["Asia/Phnom_Penh", "Asia/Bangkok", "Asia/Ho_Chi_Minh", "Asia/Shanghai", "Asia/Singapore", "Etc/UTC", settings.timeZone, ...Intl.supportedValuesOf("timeZone")])];
  const filteredZones = zones.filter(zone => zone === settings.timeZone || zone.toLowerCase().includes(zoneSearch.toLowerCase().replaceAll(" ", "_")));

  function update<Key extends keyof RestaurantSettings>(key: Key, value: RestaurantSettings[Key]) {
    setSettings(prior => ({ ...prior, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const payload = mergeSection(saved, settings, section);
      if (section === "general" && logoFile) {
        const form = new FormData();
        form.set("image", logoFile);
        const { data: uploaded } = await axios.post<{ logoUrl: string }>("/api/restaurant-logo", form);
        payload.logoUrl = uploaded.logoUrl;
        update("logoUrl", uploaded.logoUrl);
        setLogoFile(null);
      }
      const { data } = await axios.put<RestaurantSettings>("/api/restaurant/settings", payload);
      setSaved(data);
      setSettings(prior => ({ ...mergeSection(prior, data, section), version: data.version }));
      toast.success(t("Restaurant settings saved."));
    } catch (error) {
      setMessage(getApiErrorMessage(error, t("Unable to save restaurant settings.")));
    } finally {
      setBusy(false);
    }
  }

  function textField(key: "nameEn" | "nameKh" | "logoUrl" | "address" | "phone" | "email" | "receiptHeader" | "receiptFooter",
    label: string, maxLength: number, type = "text", required = false) {
    return <label className={labelStyle}><Message text={label} />
      <Input type={type} maxLength={maxLength} required={required} value={settings[key] ?? ""}
        onChange={event => update(key, event.target.value || (required ? "" : null))} lang={key === "nameKh" ? "km" : undefined} />
    </label>;
  }

  return <section className="mx-auto w-full max-w-5xl space-y-5">
    <PageHeader title={<Message text="Restaurant settings" />} />
    <nav aria-label={t("Restaurant settings")} className="flex gap-1 overflow-x-auto rounded-xl border bg-card p-1.5">
      {sections.map(({ id, label, icon: Icon }) => <button key={id} type="button" disabled={busy}
        aria-current={id === section ? "page" : undefined} onClick={() => { setSection(id); setMessage(""); }}
        className={`flex min-h-11 shrink-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${id === section ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
        <Icon className="size-4" aria-hidden="true" /><Message text={label} />
        {(isSectionDirty(saved, settings, id) || (id === "general" && logoFile !== null)) && <span className="size-2 rounded-full bg-current" title={t("Unsaved changes")} />}
      </button>)}
    </nav>
    <form onSubmit={submit} className="space-y-4">
      <fieldset key={section + revision} disabled={busy} className="space-y-4">
        {section === "general" && <>
          <Card title="Restaurant details"><div className={grid}>
            {textField("nameEn", "Restaurant name (English)", 160, "text", true)}
            {textField("nameKh", "Restaurant name (Khmer)", 160, "text", true)}
            {textField("phone", "Phone", 40, "tel")}
            {textField("email", "Email", 254, "email")}
            <div className="sm:col-span-2">{textField("address", "Address", 500)}</div>
                        <div className="sm:col-span-2 space-y-3 rounded-lg border p-4">
              <div className="flex flex-wrap items-center gap-4">
                {settings.logoUrl && (settings.logoUrl.startsWith("/api/restaurant-logo/") || (settings.logoUrl.startsWith("https://") && URL.canParse(settings.logoUrl))) && <Image src={settings.logoUrl} alt={t("Restaurant logo")} width={64} height={64} unoptimized className="size-16 rounded-lg border object-contain" />}
                <div className="min-w-0 flex-1 space-y-2">
                  <label className={labelStyle}><Message text="Restaurant logo" />
                    <Input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => {
                      const file = event.target.files?.[0];
                      if (file && file.size > 2 * 1024 * 1024) {
                        setMessage(t("Choose a JPG, PNG or WebP image up to 2 MB."));
                        event.target.value = "";
                        return;
                      }
                      setMessage("");
                      setLogoFile(file ?? null);
                    }} />
                  </label>
                  {logoFile && <p className="break-all text-sm text-muted-foreground">{logoFile.name}</p>}
                  <p className="text-xs text-muted-foreground"><Message text="Choose a JPG, PNG or WebP image up to 2 MB." /></p>
                </div>
                {(settings.logoUrl || logoFile) && <Button type="button" variant="outline" onClick={() => { setLogoFile(null); update("logoUrl", null); setRevision(value => value + 1); }}><Message text="Clear" /></Button>}
              </div>
              <details className="text-sm">
                <summary className="cursor-pointer text-muted-foreground"><Message text="Logo URL (HTTPS)" /></summary>
                <Input className="mt-2" type="url" aria-label={t("Logo URL (HTTPS)")} maxLength={1000} value={settings.logoUrl?.startsWith("/") ? "" : settings.logoUrl ?? ""}
                  onChange={event => { setLogoFile(null); update("logoUrl", event.target.value || null); }} />
              </details>
            </div>
          </div></Card>
          <Card title="Opening hours"><Hours key={section} value={settings.openingHours} onChange={value => update("openingHours", value)} /></Card>
        </>}
        {section === "payment" && <>
          <Card title="Default currency"><div className={grid}>
            <label className={labelStyle}><Message text="Default currency" /><FieldSelect value={settings.currency}
              onValueChange={value => update("currency", value as RestaurantSettings["currency"])}><SelectOption>USD</SelectOption><SelectOption>KHR</SelectOption></FieldSelect></label>
            <div className={labelStyle}><Message text="Riel per US dollar" /><Choices values={ratePresets} value={settings.usdToKhrRate} onChange={value => update("usdToKhrRate", value)} /></div>
          </div></Card>
          <Card title="Payment methods"><div className={grid}>{paymentMethods.map(([value, label]) =>
            <label key={value} className="flex cursor-pointer items-center gap-3 rounded-lg border p-4 text-sm font-medium">
              <Checkbox checked={settings.paymentMethods.includes(value)} onCheckedChange={checked => update("paymentMethods", checked === true
                ? [...settings.paymentMethods, value] : settings.paymentMethods.filter(method => method !== value))} /><Message text={label} />
            </label>)}</div></Card>
        </>}
        {section === "receipt" && <>
          <Card title="Tax & service charge"><div className={grid}>
            <div className={labelStyle}><Message text="Tax (%)" /><Choices values={chargePresets} value={settings.taxPercent} suffix="%" onChange={value => update("taxPercent", value)} /></div>
            <div className={labelStyle}><Message text="Service charge (%)" /><Choices values={chargePresets} value={settings.serviceChargePercent} suffix="%" onChange={value => update("serviceChargePercent", value)} /></div>
          </div></Card>
          <Card title="Receipt"><div className={grid}>
            <label className={labelStyle}><Message text="Paper width" /><FieldSelect value={settings.receiptPaperWidth ?? 80} onValueChange={value => update("receiptPaperWidth", Number(value))}>
              <SelectOption value={58}>58 mm</SelectOption><SelectOption value={80}>80 mm</SelectOption></FieldSelect></label>
            <div />
            {textField("receiptHeader", "Receipt header", 1000)}
            {textField("receiptFooter", "Receipt footer", 1000)}
          </div></Card>
        </>}
        {section === "ordering" && <Card title="Ordering">
          <div className="divide-y">
            <div className="flex items-center justify-between gap-5 pb-5">
              <div><p className="text-sm font-semibold"><Message text="Automatically confirm customer orders" /></p>
                <p className="mt-1 text-sm text-muted-foreground"><Message text="Send customer orders directly to preparation stations." /></p></div>
              <button type="button" role="switch" aria-label={t("Automatically confirm customer orders")} aria-checked={settings.autoConfirmOrders}
                onClick={() => update("autoConfirmOrders", !settings.autoConfirmOrders)}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${settings.autoConfirmOrders ? "bg-primary" : "bg-muted-foreground/40"}`}>
                <span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${settings.autoConfirmOrders ? "left-6" : "left-1"}`} />
              </button>
            </div>
            <label className={labelStyle + " pt-5"}><Message text="Table session timeout (minutes)" />
              <FieldSelect value={customTimeout ? "custom" : settings.tableSessionTimeoutMinutes} onValueChange={value => {
                setCustomTimeout(value === "custom"); if (value !== "custom") update("tableSessionTimeoutMinutes", Number(value));
              }}>
                {timeoutPresets.map(minutes =>
                  <SelectOption key={minutes} value={minutes}>{minutes % 60 === 0 ? `${minutes / 60} h` : `${minutes} min`}</SelectOption>)}
                <SelectOption value="custom"><Message text="Custom" /></SelectOption>
              </FieldSelect>
              {customTimeout && <Input type="number" min={15} max={1440} step={1} required value={Number.isNaN(settings.tableSessionTimeoutMinutes) ? "" : settings.tableSessionTimeoutMinutes}
                onChange={event => update("tableSessionTimeoutMinutes", event.target.valueAsNumber)} />}
            </label>
          </div>
        </Card>}
        {section === "language" && <>
          <Card title="Enabled languages"><div className={grid}>{languages.map(([value, label]) =>
            <label key={value} className="flex items-center gap-3 rounded-lg border p-4 text-sm font-medium">
              <Checkbox checked={settings.enabledLanguages.includes(value)} disabled={settings.defaultLanguage === value}
                onCheckedChange={checked => update("enabledLanguages", checked === true ? [...settings.enabledLanguages, value] : settings.enabledLanguages.filter(locale => locale !== value))} />
              <span lang={value}>{label}</span>
            </label>)}</div>
            <label className={labelStyle + " mt-5"}><Message text="Default language" /><FieldSelect value={settings.defaultLanguage} onValueChange={value => update("defaultLanguage", value)}>
              {languages.filter(([value]) => settings.enabledLanguages.includes(value)).map(([value, label]) => <SelectOption key={value} value={value} lang={value}>{label}</SelectOption>)}
            </FieldSelect></label>
          </Card>
          <Card title="Business time zone"><div className={labelStyle}>
            <Input aria-label={t("Search time zones")} placeholder={t("Search time zones")} value={zoneSearch} onChange={event => setZoneSearch(event.target.value)} />
            <FieldSelect aria-label={t("Business time zone")} value={settings.timeZone} onValueChange={value => update("timeZone", value)}>
              {filteredZones.map(zone => <SelectOption key={zone} value={zone}>{zone}</SelectOption>)}
            </FieldSelect>
          </div></Card>
        </>}
      </fieldset>
      {message && <Alert variant="destructive" role="alert">{message}</Alert>}
      <div className="sticky bottom-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 shadow-sm">
        <span className="flex items-center gap-2 text-sm text-muted-foreground">{!dirty && <Check className="size-4" />}<Message text={dirty ? "Unsaved changes" : "All changes saved"} /></span>
        <div className="flex gap-2">
          <Button type="button" variant="outline" disabled={busy || !dirty} onClick={() => { setSettings(prior => mergeSection(prior, saved, section)); if (section === "general") setLogoFile(null); if (section === "ordering") setCustomTimeout(!timeoutPresets.includes(saved.tableSessionTimeoutMinutes)); setRevision(value => value + 1); setMessage(""); }}><RotateCcw /><Message text="Reset changes" /></Button>
          <Button type="submit" disabled={busy || !dirty || (section === "payment" && settings.paymentMethods.length === 0)}><Save /><Message text={busy ? "Saving…" : "Save settings"} /></Button>
        </div>
      </div>
    </form>
  </section>;
}
