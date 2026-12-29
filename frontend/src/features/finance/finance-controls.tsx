import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Link from "next/link";
import { DatePicker } from "@/components/date-picker";
import { Button } from "@/components/ui/button";
import { Message } from "@/features/preferences/provider";
import type { FinancePage } from "./types";

export const fieldClass = "h-10 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/40";
export const sectionClass = "space-y-4 rounded-xl border bg-card p-5 shadow-xs";
export const tableClass = "w-full text-left text-sm [&_td]:px-4 [&_td]:py-3 [&_th]:bg-muted/50 [&_th]:px-4 [&_th]:py-3 [&_th]:font-medium [&_th]:text-muted-foreground [&_tbody_tr:hover]:bg-muted/30";

export const financePageSize = 25;

export function DateFields({ query }: { query: URLSearchParams }) {
  return <>
    <label className="grid gap-1 text-sm"><Message text="From" /><DatePicker label="From" name="from" defaultValue={query.get("from") ?? ""} /></label>
    <label className="grid gap-1 text-sm"><Message text="To" /><DatePicker label="To" name="to" defaultValue={query.get("to") ?? ""} /></label>
  </>;
}

export function FinancePager({ path, page, query }: { path: string; page: FinancePage<unknown>; query: URLSearchParams }) {
  const url = (number: number) => {
    const values = new URLSearchParams(query);
    values.set("page", String(number));
    return `${path}?${values}`;
  };
  return <nav className="flex items-center gap-2" aria-label="Pagination">
    {page.page > 1 && <Button size="sm" variant="outline" asChild><Link href={url(page.page - 1)}><Message text="Previous" /></Link></Button>}
    {page.page * financePageSize < page.total && <Button size="sm" variant="outline" asChild><Link href={url(page.page + 1)}><Message text="Next" /></Link></Button>}
  </nav>;
}


export function FinanceSelect({ label, name, options, defaultValue, value, onValueChange, disabled }: {
  label: string; name?: string; options: readonly (readonly [string, string])[];
  defaultValue?: string; value?: string; onValueChange?: (value: string) => void; disabled?: boolean;
}) {
  return <label className="grid min-w-0 gap-1.5 text-sm font-medium">
    <Message text={label} />
    <Select name={name} defaultValue={defaultValue} value={value} onValueChange={onValueChange} disabled={disabled}>
      <SelectTrigger className="h-10 w-full min-w-0 bg-background"><SelectValue /></SelectTrigger>
      <SelectContent>{options.map(([code, text]) => <SelectItem key={code} value={code}><Message text={text} /></SelectItem>)}</SelectContent>
    </Select>
  </label>;
}
