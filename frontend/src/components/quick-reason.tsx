"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Message, useMessages } from "@/features/preferences/provider";

export const cancellationReasons = ["Customer changed mind", "Wrong order", "Out of stock", "Duplicate order", "Service issue"];
export const purchaseCancellationReasons = ["Duplicate order", "Supplier unavailable", "Wrong order", "No longer needed"];
export const refundReasons = ["Wrong order", "Duplicate payment", "Service issue", "Customer changed mind"];
export const discountReasons = ["Promotion", "Regular customer", "Staff discount", "Manager approval", "Service issue"];

export function QuickReason({ label, reasons, value, onChange, name = "reason", required = true, disabled = false }: {
  label: string; reasons: readonly string[]; value?: string; onChange?: (value: string) => void;
  name?: string; required?: boolean; disabled?: boolean;
}) {
  const t = useMessages();
  const [draft, setDraft] = useState("");
  const current = value ?? draft;
  const change = onChange ?? setDraft;
  return <div className="space-y-2">
    <label className="grid gap-1 text-sm"><Message text={label} />
      <input name={name} className="min-h-11 w-full rounded-md border border-input bg-background px-3" required={required}
        maxLength={300} disabled={disabled} value={current} onChange={event => change(event.target.value)} placeholder={t("Choose or enter a reason")} />
    </label>
    <div className="flex flex-wrap gap-2">
      {reasons.map(reason => <Button key={reason} type="button" size="sm" variant={current === reason ? "secondary" : "outline"}
        aria-pressed={current === reason} disabled={disabled} onClick={() => change(reason)}><Message text={reason} /></Button>)}
    </div>
  </div>;
}
