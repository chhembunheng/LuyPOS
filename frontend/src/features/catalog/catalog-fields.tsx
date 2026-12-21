import type { ComponentProps, ReactNode } from "react";
import { Input } from "@/components/ui/input";

export const selectStyle = "h-11 rounded-md border border-[#B8C1CF] bg-white px-3 text-sm focus-visible:outline-[#FF843D]";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid content-start gap-1 text-sm font-medium">{label}{children}</label>;
}

export function TextField({ label, ...props }: ComponentProps<"input"> & { label: string }) {
  return <Field label={label}><Input {...props} /></Field>;
}

export function Names({ item }: { item?: { name: string; nameKh: string | null } }) {
  return (
    <>
      <TextField label="Name (English)" name="name" required maxLength={160} defaultValue={item?.name} />
      <TextField label="Name (Khmer)" name="nameKh" lang="km" maxLength={160} defaultValue={item?.nameKh ?? ""} />
    </>
  );
}

export function StatusFields({ item }: { item?: { isActive: boolean; displayOrder: number } }) {
  return (
    <>
      <TextField label="Display order" name="displayOrder" type="number" required min={0} max={1000000} defaultValue={item?.displayOrder ?? 0} />
      <label className="flex items-center gap-2 self-end pb-3 text-sm">
        <input name="isActive" type="checkbox" defaultChecked={item?.isActive ?? true} /> Available
      </label>
    </>
  );
}

export function localFields(data: FormData) {
  return {
    name: String(data.get("name") ?? ""),
    nameKh: optionalField(data, "nameKh"),
    displayOrder: Number(data.get("displayOrder")),
    isActive: data.has("isActive"),
  };
}

export function optionalField(data: FormData, key: string) {
  const value = String(data.get(key) ?? "").trim();
  return value || null;
}

export function NameCell({ name, nameKh }: { name: string; nameKh?: string | null }) {
  return <><span className="font-semibold">{name}</span>{nameKh && <span lang="km" className="mt-0.5 block text-sm text-slate-600">{nameKh}</span>}</>;
}

export function money(amount: number) {
  return new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);
}
