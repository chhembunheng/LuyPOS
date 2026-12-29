"use client";

import { toast } from "sonner";

import { DatePicker } from "@/components/date-picker";
import { displayDate } from "@/lib/dates";

import { Message, useMessages } from "@/features/preferences/provider";
import { FieldSelect, SelectOption } from "@/components/field-select";
import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { money, readable, receiptDate } from "@/features/billing/display";
import { restaurantApi } from "@/features/billing/routes";
import { can, type EmployeeSession } from "@/features/identity/access";
import { getApiErrorMessage } from "@/lib/api-error";
import { recordNumber } from "@/lib/record-number";
import { InventoryNav, cardClass, inputClass, tableClass } from "./navigation";
import { inventoryRoutes, purchasePage } from "./routes";
import type { Page, ProductOption, ProductOptions, Purchase, SupplierOption } from "./types";

type DraftLine = { product: ProductOption; quantity: string; cost: string };

export function PurchaseEditor({ employee, initial, initialSuppliers, initialProducts, today }: {
  employee: EmployeeSession; initial?: Purchase; initialSuppliers: SupplierOption[]; initialProducts: ProductOptions; today: string;
}) {
  const t = useMessages();
  const router = useRouter();
  const [purchase, setPurchase] = useState(initial);
  const [suppliers, setSuppliers] = useState(initialSuppliers);
  const [products, setProducts] = useState(initialProducts.items);
  const [selectedSupplier, setSelectedSupplier] = useState<SupplierOption | null>(initial ?
    { id: initial.supplierId, code: initial.supplierCode, name: initial.supplierName } : null);
  const [supplierSearch, setSupplierSearch] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [productId, setProductId] = useState("");
  const [date, setDate] = useState(today);
  const [reference, setReference] = useState(initial?.reference ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [lines, setLines] = useState<DraftLine[]>(initial?.items.map(line => ({
    product: { id: line.productId, sku: line.sku, name: line.productName }, quantity: String(line.quantity), cost: String(line.unitCost),
  })) ?? []);
  const [dirty, setDirty] = useState(!initial);
  const [error, setError] = useState("");
  const [cancelReason, setCancelReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submission = useRef<{ details: string; key: string } | null>(null);
  const draft = !purchase || purchase.status === "DRAFT";
  const edit = draft && can(employee, purchase ? "purchase.update" : "purchase.create");
  const currency = purchase?.currency ?? initialProducts.currency;
  const available = products.filter(product => !lines.some(line => line.product.id === product.id));
  const supplierOptions = selectedSupplier && !suppliers.some(item => item.id === selectedSupplier.id) ? [selectedSupplier, ...suppliers] : suppliers;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await action(); }
    catch (failure) { setError(getApiErrorMessage(failure, "The purchase could not be updated.")); }
    finally { setBusy(false); }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (!edit || !selectedSupplier || !lines.length) return;
    const body = { supplierId: selectedSupplier.id, reference: reference || null, purchaseDate: date, notes: notes || null,
      items: lines.map(line => ({ productId: line.product.id, quantity: Number(line.quantity), unitCost: Number(line.cost) })),
      revision: purchase?.revision ?? null };
    const details = JSON.stringify(body);
    if (submission.current?.details !== details) submission.current = { details, key: crypto.randomUUID() };
    const payload = { ...body, requestKey: submission.current.key };
    void run(async () => {
      const response = purchase
        ? await axios.put<Purchase>(restaurantApi(`purchases/${purchase.id}`), payload)
        : await axios.post<Purchase>(restaurantApi("purchases"), payload);
      setPurchase(response.data);
      setDirty(false);
      if (!purchase) router.replace(purchasePage(response.data.id));
      toast.success(t("Draft saved."));
    });
  }

  function action(kind: "receive" | "cancel") {
    if (!purchase || dirty) return;
    if (kind === "receive" && !window.confirm("Receive every item in this purchase into stock?")) return;
    void run(async () => {
      const response = await axios.post<Purchase>(restaurantApi(`purchases/${purchase.id}/${kind}`),
        { revision: purchase.revision, reason: kind === "cancel" ? cancelReason : null });
      setPurchase(response.data);
      setCancelReason(null);
      toast.success(t(kind === "receive" ? "Purchase received into inventory." : "Draft purchase cancelled."));
    });
  }

  return <section className="max-w-6xl space-y-4">
    <header className="flex flex-wrap justify-between gap-3">
      <div><h1 className="text-3xl font-semibold">{purchase?.number ?? "New purchase"}</h1>
        {purchase && <p className="text-sm text-muted-foreground">{readable(purchase.status)} · {purchase.supplierName} · {displayDate(purchase.purchaseDate)}</p>}
      </div>
      <Button asChild variant="outline"><Link href={inventoryRoutes.purchases}><Message text="Back to purchases" /></Link></Button>
    </header>
    <InventoryNav employee={employee} current={inventoryRoutes.purchases} />
    {error && <Alert variant="destructive" role="alert">{error}</Alert>}
    {edit && <form onSubmit={save} className="space-y-4 rounded-lg border bg-card p-4">
      <fieldset disabled={busy} className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2">
          <label className="grid gap-1 text-sm"><Message text="Supplier" />
            <FieldSelect required value={selectedSupplier?.id ?? ""} onValueChange={selectedValue => {
              setSelectedSupplier(supplierOptions.find(option => option.id === Number(selectedValue)) ?? null); setDirty(true);
            }}>
              <SelectOption value=""><Message text="Choose an active supplier" /></SelectOption>
              {supplierOptions.map(item => <SelectOption key={item.id} value={item.id}>{item.code} · {item.name}</SelectOption>)}
            </FieldSelect>
          </label>
          <div className="flex items-end gap-2">
            <input className={`${inputClass} w-full`} maxLength={100} aria-label={t("Find supplier")} placeholder={t("Find supplier")} value={supplierSearch} onChange={event => setSupplierSearch(event.target.value)} />
            <Button type="button" variant="outline" onClick={() => void run(async () => {
              const result = await axios.get<Page<SupplierOption>>(restaurantApi("purchases/suppliers"), { params: { search: supplierSearch } });
              setSuppliers(result.data.items);
            })}><Message text="Find" /></Button>
          </div>
          <label className="grid gap-1 text-sm"><Message text="Purchase date" /><DatePicker label="Purchase date" required value={date}
            onChange={value => { setDate(value); setDirty(true); }} /></label>
          <label className="grid gap-1 text-sm"><Message text="Supplier document reference" /><input className={inputClass} maxLength={100} value={reference}
            onChange={event => { setReference(event.target.value); setDirty(true); }} /></label>
        </div>
        <label className="grid gap-1 text-sm"><Message text="Notes" /><textarea className={`${inputClass} py-2`} maxLength={500} value={notes}
          onChange={event => { setNotes(event.target.value); setDirty(true); }} /></label>
        <div className="flex flex-wrap items-end gap-2 border-t pt-3">
          <input className={inputClass} aria-label="Find DIRECT product" placeholder={t("Find product or SKU")} maxLength={100}
            value={productSearch} onChange={event => setProductSearch(event.target.value)} />
          <Button type="button" variant="outline" onClick={() => void run(async () => {
            const result = await axios.get<ProductOptions>(restaurantApi("purchases/products"), { params: { search: productSearch } });
            setProducts(result.data.items); setProductId("");
          })}><Message text="Find products" /></Button>
          <FieldSelect aria-label={t("Add DIRECT product")} value={productId} onValueChange={selectedValue => setProductId(selectedValue)}>
            <SelectOption value=""><Message text="Choose a DIRECT product" /></SelectOption>
            {available.map(item => <SelectOption key={item.id} value={item.id}>{item.sku} · {item.name}</SelectOption>)}
          </FieldSelect>
          <Button type="button" disabled={!productId || lines.length >= 100} onClick={() => {
            const product = available.find(item => item.id === Number(productId));
            if (product) { setLines([...lines, { product, quantity: "1", cost: "" }]); setProductId(""); setDirty(true); }
          }}><Message text="Add line" /></Button>
        </div>
        {lines.map(line => <div key={line.product.id} className="grid items-end gap-2 rounded border p-3 md:grid-cols-[1fr_8rem_10rem_auto]">
          <p className="font-medium">{line.product.name}<small className="block text-muted-foreground">{line.product.sku}</small></p>
          <label className="grid gap-1 text-sm"><Message text="Quantity" /><input type="number" className={inputClass} min={1} max={2147483647} required value={line.quantity}
            onChange={event => { setLines(lines.map(item => item === line ? { ...item, quantity: event.target.value } : item)); setDirty(true); }} /></label>
          <label className="grid gap-1 text-sm"><Message text="Unit cost (" />{currency})<input type="number" className={inputClass} min={0} step="0.01" required value={line.cost}
            onChange={event => { setLines(lines.map(item => item === line ? { ...item, cost: event.target.value } : item)); setDirty(true); }} /></label>
          <Button variant="outline" type="button" onClick={() => { setLines(lines.filter(item => item !== line)); setDirty(true); }}><Message text="Remove" /></Button>
        </div>)}
        <Button type="submit" disabled={!lines.length || !selectedSupplier || !dirty}><Message text="Save draft" /></Button>
      </fieldset>
    </form>}
    {purchase && <>
      <div className={cardClass}><table className={tableClass}>
        <thead className="bg-muted"><tr>{["#", "Saved lines", "Quantity", "Unit cost", "Line total"].map(label => <th key={label} scope="col"><Message text={label} /></th>)}</tr></thead>
        <tbody className="divide-y">{purchase.items.map((line, index) => <tr key={line.id}><td className="w-14 tabular-nums">{recordNumber(index)}</td><th scope="row">{line.productName} · {line.sku}</th>
          <td>{line.quantity}</td><td>{money(line.unitCost, currency)}</td><td>{money(line.total, currency)}</td></tr>)}</tbody>
      </table><p className="border-t p-3 font-semibold"><Message text="Total" /> {money(purchase.total, currency)}</p></div>
      {purchase.reference && <p><Message text="Supplier reference" /> {purchase.reference}</p>}
      {purchase.receivedAt && <p><Message text="Received" /> {receiptDate(purchase.receivedAt)}</p>}
      {purchase.cancellationReason && <p><Message text="Cancellation reason ·" /> {purchase.cancellationReason}</p>}
      {draft && <div className="flex flex-wrap gap-2">
        {can(employee, "purchase.receive") && <Button type="button" disabled={busy || dirty} onClick={() => action("receive")}><Message text="Receive purchase" /></Button>}
        {can(employee, "purchase.cancel") && <Button type="button" variant="outline" disabled={busy || dirty} onClick={() => setCancelReason("")}><Message text="Cancel draft" /></Button>}
      </div>}
      {draft && cancelReason !== null && <form className="flex flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); action("cancel"); }}>
        <label className="grid gap-1 text-sm"><Message text="Cancellation reason" /><input className={inputClass} required maxLength={300} value={cancelReason}
          onChange={event => setCancelReason(event.target.value)} /></label>
        <Button type="submit" disabled={busy || dirty}><Message text="Confirm cancellation" /></Button>
        <Button type="button" variant="outline" onClick={() => setCancelReason(null)}><Message text="Keep draft" /></Button>
      </form>}
    </>}
  </section>;
}

