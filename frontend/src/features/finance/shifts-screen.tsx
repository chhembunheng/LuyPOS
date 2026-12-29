"use client";

import { toast } from "sonner";

import axios from "axios";
import Form from "next/form";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { money, readable, receiptDate } from "@/features/billing/display";
import { restaurantApi } from "@/features/billing/routes";
import { can, type EmployeeSession } from "@/features/identity/access";
import { Message, useMessages } from "@/features/preferences/provider";
import { recordNumber } from "@/lib/record-number";
import { DateFields, FinancePager, FinanceSelect, fieldClass, financePageSize, sectionClass, tableClass } from "./finance-controls";
import { financeRoutes } from "./routes";
import type { FinancePage, Shift, ShiftRow } from "./types";
import { useFinanceAction } from "./use-finance-action";

export function ShiftsScreen({ employee, initial, history, query }: {
  employee: EmployeeSession; initial: Shift | null; history: FinancePage<ShiftRow>; query: string;
}) {
  const router = useRouter();
  const t = useMessages();
  const [active, setActive] = useState(initial);
  const [selected, setSelected] = useState<Shift | null>(null);
  const [currency, setCurrency] = useState("USD");
  const [movement, setMovement] = useState("IN");
  const { busy, error, requestKey, run } = useFinanceAction();
  const params = new URLSearchParams(query);

  function open(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = { openingUsd: Number(data.get("usd")), openingKhr: Number(data.get("khr")) };
    void run(async () => {
      const result = await axios.post<Shift>(restaurantApi("shifts"), { ...body, requestKey: requestKey(body) });
      toast.success(t("Shift opened."));
      setActive(result.data);
      router.refresh();
    });
  }

  function cash(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = { kind: data.get("kind"), currency, amount: Number(data.get("amount")), reason: data.get("reason") };
    const id = active?.id;
    if (!id) return;
    const form = event.currentTarget;
    void run(async () => {
      const result = await axios.post<Shift>(restaurantApi(`shifts/${id}/cash`), { ...body, requestKey: requestKey(body) });
      toast.success(t("Cash movement recorded."));
      setActive(result.data);
      form.reset();
      setMovement("IN");
    });
  }

  function close(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = active?.id;
    if (!id) return;
    const data = new FormData(event.currentTarget);
    void run(async () => {
      const result = await axios.post<Shift>(restaurantApi(`shifts/${id}/close`), {
        actualUsd: Number(data.get("usd")), actualKhr: Number(data.get("khr")), note: data.get("note") || null,
      });
      setActive(null);
      setSelected(result.data);
      toast.success(t("Shift closed."));
      router.refresh();
    });
  }

  return <section className="w-full min-w-0 space-y-5">
    <header className="flex flex-wrap justify-between gap-2"><h1 className="text-3xl font-semibold"><Message text="Cashier shifts" /></h1>
      {active && <Button variant="outline" disabled={busy} onClick={() => void run(async () => {
        const result = await axios.get<Shift | null>(restaurantApi("shifts/current"));
        setActive(result.status === 204 ? null : result.data);
      })}><Message text="Refresh" /></Button>}</header>
    {error && <Alert role="alert" variant="destructive">{error}</Alert>}
    {!active && can(employee, "shift.open") && <form className={sectionClass} onSubmit={open}>
      <h2 className="font-semibold"><Message text="Open shift" /></h2>
      <DrawerCount label="Opening cash" />
      <Button type="submit" disabled={busy}><Message text="Open shift" /></Button>
    </form>}
    {active && <>
      <ShiftSummary shift={active} />
      <div className="grid gap-4 lg:grid-cols-2">
        {can(employee, "shift.cash") && <form className={sectionClass} onSubmit={cash}>
          <h2 className="font-semibold"><Message text="Cash movement" /></h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <FinanceSelect label="Movement" name="kind" value={movement} onValueChange={setMovement} options={[["IN", "Cash in"], ["OUT", "Cash out"]]} disabled={busy} />
            <FinanceSelect label="Currency" value={currency} onValueChange={setCurrency} options={[["USD", "USD"], ["KHR", "KHR"]]} disabled={busy} />
            <label className="grid gap-1 text-sm"><Message text="Amount" /><input className={fieldClass} required name="amount" type="number"
              min={currency === "USD" ? "0.01" : "1"} step={currency === "USD" ? "0.01" : "1"} /></label>
            <label className="grid gap-1 text-sm"><Message text="Reason" /><input className={fieldClass} required name="reason" maxLength={300} /></label>
          </div>
          <Button type="submit" disabled={busy}><Message text="Record cash movement" /></Button>
        </form>}
        {can(employee, "shift.close") && <form className={sectionClass} onSubmit={close}>
          <h2 className="font-semibold"><Message text="Close shift" /></h2>
          <DrawerCount label="Actual cash" />
          <label className="grid gap-1 text-sm"><Message text="Closing note" /><input className={fieldClass} name="note" maxLength={300} /></label>
          <Button type="submit" disabled={busy}><Message text="Close shift" /></Button>
        </form>}
      </div>
    </>}
    {selected && <div className="space-y-2"><ShiftSummary shift={selected} />
      <Button variant="outline" onClick={() => setSelected(null)}><Message text="Close details" /></Button></div>}
    <h2 className="text-xl font-semibold"><Message text="Shift history" /></h2>
    <Form className="grid items-end gap-3 rounded-xl border bg-card p-4 sm:grid-cols-[1fr_1fr_auto]" action={financeRoutes.shifts} key={query}><DateFields query={params} />
      <Button type="submit" variant="outline"><Message text="Filter" /></Button></Form>
    <div className="overflow-x-auto rounded-xl border bg-card"><table className={tableClass}>
      <thead><tr>{["#", "Cashier", "Opened", "Closed", "Actions"].map(label => <th scope="col" key={label}><Message text={label} /></th>)}</tr></thead>
      <tbody className="divide-y">{history.items.map((row, index) => <tr key={row.id}>
        <td className="w-14 tabular-nums">{recordNumber(index, history.page, financePageSize)}</td>
        <td>{row.cashier}</td><td>{receiptDate(row.openedAt)}</td><td>{row.closedAt ? receiptDate(row.closedAt) : "—"}</td>
        <td><Button size="sm" variant="outline" disabled={busy} onClick={() => void run(async () => {
          const result = await axios.get<Shift>(restaurantApi(`shifts/${row.id}`));
          setSelected(result.data);
        })}><Message text="View" /></Button></td>
      </tr>)}</tbody></table>
      {!history.items.length && <p className="p-4"><Message text="No shifts match these filters." /></p>}
    </div>
    <FinancePager path={financeRoutes.shifts} page={history} query={params} />
  </section>;
}

function DrawerCount({ label }: { label: string }) {
  return <div className="grid gap-2 sm:grid-cols-2">{["usd", "khr"].map(currency => <label key={currency} className="grid gap-1 text-sm">
    <span><Message text={label} /> · {currency.toUpperCase()}</span>
    <input className={fieldClass} name={currency} required type="number" min="0" step={currency === "usd" ? "0.01" : "1"}
      defaultValue={label === "Opening cash" ? "0" : undefined} />
  </label>)}</div>;
}

function ShiftSummary({ shift }: { shift: Shift }) {
  return <section className={sectionClass}>
    <div><h2 className="font-semibold">#{shift.id} · {shift.cashier}</h2>
      <p className="text-sm text-muted-foreground">{receiptDate(shift.openedAt)} · <Message text={shift.closedAt ? "Closed" : "Open"} /></p></div>
    <div className="grid gap-3 md:grid-cols-2">{shift.cash.map(drawer => <div key={drawer.currency} className="rounded-md border p-3">
      <h3 className="font-semibold">{drawer.currency}</h3>
      <dl className="grid grid-cols-[1fr_auto] gap-1 text-sm">
        {([["Opening cash", drawer.opening], ["Cash in", drawer.in], ["Cash out", drawer.out], ["Cash sales", drawer.sales],
          ["Cash refunds", drawer.refunds], ["Drawer expenses", drawer.expenses], ["Expected cash", drawer.expected], ["Actual cash", drawer.actual],
          ["Cash difference", drawer.difference]] as const).filter(([, amount]) => amount !== null).map(([label, amount]) => [
            <dt key={label}><Message text={label} /></dt>, <dd className="text-right" key={label + "-amount"}>{money(amount!, drawer.currency)}</dd>,
          ])}</dl>
      </div>)}</div>
    {shift.closingNote && <p className="text-sm">{shift.closingNote}</p>}
    {!!shift.entries.length && <div className="overflow-x-auto"><table className={tableClass}>
      <thead><tr>{["#", "Movement", "Amount", "Reference", "Reason", "Date"].map(label => <th key={label} scope="col"><Message text={label} /></th>)}</tr></thead>
      <tbody className="divide-y">{shift.entries.map((row, index) => <tr key={row.id}>
        <td className="w-14 tabular-nums">{recordNumber(index)}</td>
        <td><Message text={readable(row.kind)} /></td><td>{money(row.amount, row.currency)}</td>
        <td>{row.paymentId ? `PAY-${row.paymentId}` : row.refundId ? `REF-${row.refundId}` : row.expenseId ? `EXP-${row.expenseId}` : "—"}</td>
        <td>{row.reason ?? "—"}</td><td>{receiptDate(row.createdAt)}</td>
      </tr>)}</tbody></table></div>}
  </section>;
}
