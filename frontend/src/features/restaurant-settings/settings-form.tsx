"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { languageNames, locales } from "@/features/preferences/locale";
import { Message, useMessages } from "@/features/preferences/provider";
import { FieldSelect, SelectOption } from "@/components/field-select";
import type { ColumnDef } from "@tanstack/react-table";
import axios from "axios";
import { Building2, CreditCard, Languages, Pencil } from "lucide-react";
import { useCallback, useMemo, useState, type FormEvent } from "react";
import { DataTable } from "@/components/data-table/data-table";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api-error";
import { toDataFetchResult } from "@/lib/data-table-adapter";
import type { RestaurantSettings } from "./types";

const paymentMethods = [
  ["CASH_USD", "Cash (USD)"], ["CASH_KHR", "Cash (KHR)"], ["KHQR", "KHQR"],
  ["BANK_TRANSFER", "Bank transfer"], ["OTHER", "Other"],
];
const languages = locales.map(locale => [locale, languageNames[locale]] as const);
const group = "grid gap-4 rounded-lg border border-border bg-card px-5 pb-5 pt-3 sm:grid-cols-2";
const labelStyle = "grid content-start gap-1 text-sm font-medium";
const settingSections = [
  { id: "restaurant", label: "Restaurant details", icon: Building2 },
  { id: "billing", label: "Billing and receipts", icon: CreditCard },
  { id: "ordering", label: "Ordering and languages", icon: Languages },
] as const;
type SettingSection = typeof settingSections[number]["id"];
type SettingRow = { id: SettingSection; label: string; details: { label: string; value: string }[] };

export function SettingsForm({ initial }: { initial: RestaurantSettings }) {
  const t = useMessages();
  const [savedSettings, setSavedSettings] = useState(initial);
  const [settings, setSettings] = useState(initial);
  const [editor, setEditor] = useState<SettingSection | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const rows = useMemo<SettingRow[]>(() => [
    { id: "restaurant", label: "Restaurant details", details: [
      { label: "Restaurant name (English)", value: savedSettings.nameEn },
      { label: "Restaurant name (Khmer)", value: savedSettings.nameKh },
      { label: "Phone", value: savedSettings.phone || "—" },
      { label: "Business time zone", value: savedSettings.timeZone },
    ] },
    { id: "billing", label: "Billing and receipts", details: [
      { label: "Default currency", value: savedSettings.currency },
      { label: "Riel per US dollar", value: String(savedSettings.usdToKhrRate) },
      { label: "Tax (%)", value: String(savedSettings.taxPercent) },
      { label: "Service charge (%)", value: String(savedSettings.serviceChargePercent) },
    ] },
    { id: "ordering", label: "Ordering and languages", details: [
      { label: "Table session timeout (minutes)", value: String(savedSettings.tableSessionTimeoutMinutes) },
      { label: "Automatically confirm customer orders", value: t(savedSettings.autoConfirmOrders ? "Yes" : "No") },
      { label: "Default language", value: languages.find(([value]) => value === savedSettings.defaultLanguage)?.[1] ?? savedSettings.defaultLanguage },
    ] },
  ], [savedSettings, t]);
  const initialData = useMemo(() => toDataFetchResult({ items: rows, page: 1, pageSize: 10, total: rows.length }), [rows]);
  const fetchDataFn = useCallback(async () => initialData, [initialData]);
  const openEditor = useCallback((section: SettingSection) => {
    setSettings(savedSettings);
    setMessage("");
    setFailed(false);
    setEditor(section);
  }, [savedSettings]);
  const getColumns = useCallback((): ColumnDef<SettingRow, unknown>[] => [
    { accessorKey: "label", header: () => <Message text="Settings" />, enableSorting: false, size: 220,
      cell: ({ row }) => {
        const Icon = settingSections.find(section => section.id === row.original.id)!.icon;
        return <div className="flex items-center gap-3 font-semibold"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted"><Icon className="size-4" aria-hidden="true" /></span><Message text={row.original.label} /></div>;
      } },
    { id: "details", header: () => <Message text="Value" />, enableSorting: false, size: 560,
      cell: ({ row }) => <dl className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
        {row.original.details.map(detail => <div key={detail.label} className="min-w-0">
          <dt className="text-xs text-muted-foreground"><Message text={detail.label} /></dt><dd className="break-words font-medium whitespace-normal">{detail.value}</dd>
        </div>)}
      </dl> },
    { id: "actions", header: () => <div className="text-right"><Message text="Actions" /></div>, enableSorting: false, size: 100,
      cell: ({ row }) => <div className="flex justify-end"><Button variant="outline" size="sm" onClick={() => openEditor(row.original.id)}>
        <Pencil aria-hidden="true" /><Message text="Edit" />
      </Button></div> },
  ], [openEditor]);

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
      setSavedSettings(data);
      setEditor(null);
      setFailed(false);
      setMessage(t("Restaurant settings saved."));
    } catch (error) {
      setFailed(true);
      setMessage(getApiErrorMessage(error, t("Unable to save restaurant settings.")));
    } finally {
      setBusy(false);
    }
  }

  function textField(key: "nameEn" | "nameKh" | "logoUrl" | "address" | "phone" | "email" | "openingHours" | "receiptHeader" | "receiptFooter" | "timeZone",
    label: string, maxLength: number, type = "text", required = false) {
    return (
      <label className={labelStyle}>
        <Message text={label} />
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
        <Message text={label} />
        <Input type="number" required min={min} max={max} step={step}
          value={Number.isNaN(settings[key]) ? "" : settings[key]}
          onChange={(event) => update(key, event.target.valueAsNumber)} />
      </label>
    );
  }

  return (
    <section className="max-w-7xl space-y-5">
      <h1 className="text-3xl font-semibold"><Message text="Restaurant settings" /></h1>
      {message && !editor && <Alert variant={failed ? "destructive" : "success"} role={failed ? "alert" : "status"}>{message}</Alert>}
      <DataTable<SettingRow, unknown> getColumns={getColumns} fetchDataFn={fetchDataFn} initialData={initialData} idField="id"
        exportConfig={{ entityName: "settings", columnMapping: {}, columnWidths: [], headers: [], enableCsv: false, enableExcel: false }}
        config={{ columnResizingTableId: "luypos-settings", enableRowSelection: false, enableDateFilter: false, enableExport: false,
          enablePagination: false, enableSearch: false, enableColumnFilters: false, enableColumnVisibility: false, enableColumnResizing: false,
          enableUrlState: false, enableToolbar: false, manualSorting: false }} />
      <Dialog open={editor !== null} onOpenChange={open => { if (!open && !busy) { setEditor(null); setMessage(""); } }}>
        {editor && <DialogContent showCloseButton={false} aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
          <DialogTitle><Message text={settingSections.find(section => section.id === editor)!.label} /></DialogTitle>
      <form className="grid gap-5" onSubmit={submit}>
        {editor === "restaurant" && <fieldset className={group} disabled={busy}>
          {textField("nameEn", "Restaurant name (English)", 160, "text", true)}
          {textField("nameKh", "Restaurant name (Khmer)", 160, "text", true)}
          {textField("logoUrl", "Logo URL (HTTPS)", 1000, "url")}
          {textField("address", "Address", 500)}
          {textField("phone", "Phone", 40, "tel")}
          {textField("email", "Email", 254, "email")}
          {textField("openingHours", "Opening hours", 1000)}
          {textField("timeZone", "Business time zone", 100, "text", true)}
        </fieldset>}

        {editor === "billing" && <fieldset className={group} disabled={busy}>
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
                  <Checkbox checked={settings.paymentMethods.includes(value)}
                    onCheckedChange={checkedValue => update("paymentMethods", (checkedValue === true)
                      ? [...settings.paymentMethods, value] : settings.paymentMethods.filter((item) => item !== value))} />
                  <Message text={label} />
                </label>
              ))}
            </div>
          </fieldset>
        </fieldset>}

        {editor === "ordering" && <fieldset className={group} disabled={busy}>
          {decimalField("tableSessionTimeoutMinutes", "Table session timeout (minutes)", 15, 1440, 1)}
          <label className="flex items-center gap-2 self-end pb-3 text-sm">
            <Checkbox checked={settings.autoConfirmOrders}
              onCheckedChange={checkedValue => update("autoConfirmOrders", (checkedValue === true))} />
            <Message text="Automatically confirm customer orders" />
          </label>
          <fieldset>
            <legend className="mb-2 text-sm font-medium"><Message text="Enabled languages" /></legend>
            <div className="flex gap-4">
              {languages.map(([value, label]) => (
                <label key={value} className="flex items-center gap-2 text-sm">
                  <Checkbox checked={settings.enabledLanguages.includes(value)}
                    disabled={settings.defaultLanguage === value} onCheckedChange={checkedValue => update("enabledLanguages",
                      (checkedValue === true) ? [...settings.enabledLanguages, value]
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
        </fieldset>}
        {message && <Alert variant={failed ? "destructive" : "success"} role={failed ? "alert" : "status"}>{message}</Alert>}
        <div className="sticky bottom-0 flex justify-end gap-2 border-t bg-card py-3">
          <Button type="button" variant="outline" disabled={busy} onClick={() => { setEditor(null); setMessage(""); }}><Message text="Cancel" /></Button>
          <Button type="submit" disabled={busy}><Message text={busy ? "Saving…" : "Save settings"} /></Button>
        </div>
      </form>
        </DialogContent>}
      </Dialog>
    </section>
  );
}
