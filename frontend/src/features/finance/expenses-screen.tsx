"use client";

import { QuickReason, purchaseCancellationReasons } from "@/components/quick-reason";

import { PageHeader } from "@/components/page-header";
import { toast } from "sonner";

import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/date-picker";
import { displayDate } from "@/lib/dates";
import axios from "axios";
import Form from "next/form";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { money, readable } from "@/features/billing/display";
import { restaurantApi } from "@/features/billing/routes";
import { can, type EmployeeSession } from "@/features/identity/access";
import { Message, useMessages } from "@/features/preferences/provider";
import { recordNumber } from "@/lib/record-number";
import { DateFields, FinancePager, FinanceSelect, fieldClass, financePageSize, sectionClass, tableClass } from "./finance-controls";
import { financeRoutes } from "./routes";
import type { Expense, FinancePage } from "./types";
import { useFinanceAction } from "./use-finance-action";

const categories = ["ELECTRICITY", "WATER", "RENT", "SALARY", "INGREDIENTS", "TRANSPORTATION", "MAINTENANCE", "OTHER"];

export function ExpensesScreen({ employee, result, query }: {
  employee: EmployeeSession; result: FinancePage<Expense>; query: string;
}) {
  const router = useRouter();
  const t = useMessages();
  const [editor, setEditor] = useState(false);
  const [currency, setCurrency] = useState("USD");
  const [selected, setSelected] = useState<number | null>(null);
  const { busy, error, requestKey, run } = useFinanceAction();
  const params = new URLSearchParams(query);
  const canManage = can(employee, "expense.manage");

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = { category: data.get("category"), currency, amount: Number(data.get("amount")), businessDay: data.get("businessDay") || null,
      description: data.get("description"), reference: data.get("reference") || null, fromDrawer: data.has("fromDrawer") };
    void run(async () => {
      await axios.post(restaurantApi("expenses"), { ...body, requestKey: requestKey(body) });
      toast.success(t("Expense recorded."));
      setEditor(false);
      router.refresh();
    });
  }

  function voidExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = new FormData(event.currentTarget).get("reason");
    void run(async () => {
      await axios.post(restaurantApi(`expenses/${selected}/void`), { reason });
      toast.success(t("Expense voided."));
      setSelected(null);
      router.refresh();
    });
  }

  return <section className="w-full min-w-0 space-y-5">
    <PageHeader title={<Message text="Operating expenses" />}>
      {canManage && <Button onClick={() => { setEditor(!editor); setSelected(null); }}><Message text="Record expense" /></Button>}
    </PageHeader>
    {error && <Alert role="alert" variant="destructive">{error}</Alert>}
    {editor && <form onSubmit={create} className={sectionClass}>
      <fieldset className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" disabled={busy}>
        <FinanceSelect label="Category" name="category" defaultValue={categories[0]} options={categories.map(category => [category, readable(category)] as const)} disabled={busy} />
        <FinanceSelect label="Currency" value={currency} onValueChange={setCurrency} options={[["USD", "USD"], ["KHR", "KHR"]]} disabled={busy} />
        <label className="grid gap-1 text-sm"><Message text="Amount" /><input className={fieldClass} name="amount" required type="number"
          min={currency === "USD" ? "0.01" : "1"} step={currency === "USD" ? "0.01" : "1"} /></label>
        <label className="grid gap-1 text-sm"><Message text="Expense date" /><DatePicker label="Expense date" name="businessDay" /></label>
        <label className="grid gap-1 text-sm"><Message text="Description" /><input className={fieldClass} name="description" required maxLength={300} /></label>
        <label className="grid gap-1 text-sm"><Message text="Reference" /><input className={fieldClass} name="reference" maxLength={100} /></label>
        {can(employee, "shift.view") && <label className="flex items-center gap-2 text-sm"><Checkbox name="fromDrawer" />
          <Message text="Paid from current cash drawer" /></label>}
      </fieldset>
      <Button type="submit" disabled={busy}><Message text="Save expense" /></Button>
    </form>}
    {selected !== null && <form onSubmit={voidExpense} className={sectionClass}>
      <QuickReason key={selected} label="Void reason" reasons={["Duplicate entry", "Incorrect amount", "Wrong expense category", ...purchaseCancellationReasons.slice(-1)]} />
      <div className="flex gap-2"><Button type="submit" variant="destructive" disabled={busy}><Message text="Void expense" /></Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => setSelected(null)}><Message text="Cancel" /></Button></div>
    </form>}
    <Form action={financeRoutes.expenses} className="grid items-end gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_auto_auto]" key={query}>
      <DateFields query={params} />
      <label className="flex h-10 items-center gap-2 text-sm"><Checkbox name="includeVoided" value="true" defaultChecked={params.has("includeVoided")} />
        <Message text="Include voided" /></label>
      <Button type="submit" variant="outline"><Message text="Filter" /></Button>
    </Form>
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className={tableClass}>
        <thead className="border-b"><tr>{["#", "Date", "Category", "Description", "Employee", "Amount", "Status", "Actions"].map(label =>
          <th scope="col" key={label}><Message text={label} /></th>)}</tr></thead>
        <tbody className="divide-y">{result.items.map((item, index) => <tr key={item.id}>
          <td className="w-14 tabular-nums">{recordNumber(index, result.page, financePageSize)}</td>
          <td className="whitespace-nowrap">{displayDate(item.businessDay)}</td><td><Message text={readable(item.category)} /></td>
          <td>{item.description}{item.reference && <small className="block text-muted-foreground">{item.reference}</small>}</td>
          <td>{item.employee}</td><td className="whitespace-nowrap">{money(item.amount, item.currency)}</td>
          <td>{item.voidedAt ? <><Message text="Voided" /><span className="block">{item.voidReason}</span></> :
            <Message text={item.shiftId ? "Cash drawer" : "Recorded"} />}</td>
          <td>{canManage && !item.voidedAt && <Button size="sm" variant="outline" onClick={() => { setSelected(item.id); setEditor(false); }}>
            <Message text="Void" />
          </Button>}</td>
        </tr>)}</tbody>
      </table>
      {!result.items.length && <p className="p-4"><Message text="No expenses match these filters." /></p>}
    </div>
    <FinancePager path={financeRoutes.expenses} page={result} query={params} />
  </section>;
}
