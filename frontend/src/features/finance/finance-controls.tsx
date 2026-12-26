import Link from "next/link";
import { DatePicker } from "@/components/date-picker";
import { Button } from "@/components/ui/button";
import { Message } from "@/features/preferences/provider";
import type { FinancePage } from "./types";

export const fieldClass = "h-10 min-w-0 rounded-md border border-input bg-background px-3 text-sm";
export const sectionClass = "space-y-3 rounded-xl border bg-card p-4";
export const tableClass = "w-full text-left text-sm [&_td]:p-3 [&_th]:p-3";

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
    {page.page * 25 < page.total && <Button size="sm" variant="outline" asChild><Link href={url(page.page + 1)}><Message text="Next" /></Link></Button>}
  </nav>;
}

