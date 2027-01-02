"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Message } from "@/features/preferences/provider";
import { FieldSelect, SelectOption } from "@/components/field-select";
import Image from "next/image";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, TextField } from "@/features/catalog/catalog-fields";
import { diningRoutes } from "@/features/identity/access";
import { orderingQrResource } from "./routes";
import type { AreaOption, DiningTable, QrInfo, SessionTarget } from "./types";

export function TableEditor({ table, areas, busy, save, close }: {
  table?: DiningTable; areas: AreaOption[]; busy: boolean; save: (form: FormData) => void; close: () => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save(new FormData(event.currentTarget));
  }

  return <form className="mb-5 rounded-lg border border-border bg-card p-5" onSubmit={submit}>
    <h2 className="text-lg font-semibold">{table ? `Edit table ${table.number}` : "Add table"}</h2>
    <fieldset className="mt-4 grid gap-4 sm:grid-cols-2" disabled={busy}>
      <TextField label="Table number" name="number" required maxLength={32}
        pattern="[A-Za-z0-9][A-Za-z0-9_\x2D]{0,31}" defaultValue={table?.number} />
      <TextField label="Display name" name="displayName" required maxLength={120} defaultValue={table?.displayName} />
      <Field label="Dining area"><FieldSelect name="diningAreaId" required defaultValue={table?.diningAreaId ?? ""}>
        <SelectOption value=""><Message text="Choose a dining area" /></SelectOption>
        {table && !areas.some((item) => item.id === table.diningAreaId) && <SelectOption value={table.diningAreaId}>{table.areaName}</SelectOption>}
        {areas.map((area) => <SelectOption key={area.id} value={area.id}>{area.name}</SelectOption>)}
      </FieldSelect></Field>
      <TextField label="Seats" name="seatCapacity" type="number" min={1} max={50} required defaultValue={table?.seatCapacity ?? 4} />
      <label className="flex items-center gap-2 text-sm"><Checkbox name="isActive"  defaultChecked={table?.isActive ?? true} /> <Message text="Active" /></label>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit"><Message text={busy ? "Saving…" : "Save table"} /></Button>
        <Button variant="outline" type="button" onClick={close}><Message text="Cancel" /></Button>
      </div>
    </fieldset>
  </form>;
}

export function QrPanel({ info, tableId, close }: { info: QrInfo; tableId: number; close: () => void }) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const image = `/api/restaurant/${diningRoutes.tables.resource}/${tableId}/qr/png`;

  return <section className="mb-5 max-w-xl rounded-lg border border-border bg-card p-5">
    <div className="dining-qr-print flex flex-col items-center text-center">
      <h2 className="text-xl font-semibold"><Message text="Table" /> {info.tableNumber}</h2>
      <p className="text-sm">{info.displayName}</p>
      <p className="mt-2 text-sm"><Message text="Scan to view the menu and order" /></p>
      <Image src={image} alt={`Scan for table ${info.tableNumber}`} width={224} height={224}
        unoptimized className="mt-3" onLoad={() => setReady(true)} onError={() => setFailed(true)} />
    </div>
    {failed && <p className="mt-3 text-sm text-error" role="alert"><Message text="Unable to load the QR image." /></p>}
    <div className="mt-4 flex flex-wrap justify-center gap-2 print:hidden">
      <Button asChild variant="outline"><a href={`${image}?download=true`} download={`table-${info.tableNumber}.png`}><Message text="Download PNG" /></a></Button>
      <Button type="button" variant="outline" disabled={!ready} onClick={() => window.print()}><Message text="Print" /></Button>
      <Button asChild variant="ghost"><a href={info.url} target="_blank" rel="noreferrer"><Message text="Open guest page" /></a></Button>
      <Button type="button" variant="ghost" onClick={close}><Message text="Close" /></Button>
    </div>
  </section>;
}

export function OrderingQrPanel({ sessionId, tableNumber, close }: {
  sessionId: number; tableNumber: string; close: () => void;
}) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  return <section className="my-4 max-w-md rounded-lg border bg-card p-4">
    <div className="dining-qr-print flex flex-col items-center text-center">
      <h2 className="text-lg font-semibold"><Message text="Ordering QR" /> · <Message text="Table" /> {tableNumber}</h2>
      <p className="mt-1 text-sm text-muted-foreground"><Message text="Scan to order during this seating" /></p>
      {!failed && <Image src={`/api/restaurant/${orderingQrResource(sessionId)}/png`} alt=""
        width={224} height={224} unoptimized className="mt-3" onLoad={() => setReady(true)} onError={() => setFailed(true)} />}
    </div>
    {failed && <p className="mt-3 text-sm text-error" role="alert"><Message text="Unable to load the QR image." /></p>}
    <div className="mt-4 flex justify-center gap-2 print:hidden">
      <Button type="button" variant="outline" disabled={!ready} onClick={() => window.print()}><Message text="Print" /></Button>
      <Button type="button" variant="ghost" onClick={close}><Message text="Close" /></Button>
    </div>
  </section>;
}

export function TargetPanel({ kind, source, targets, busy, close, submit }: {
  kind: "transfer" | "merge"; source: string; targets: SessionTarget[]; busy: boolean;
  close: () => void; submit: (target: SessionTarget) => void;
}) {
  const [selected, setSelected] = useState("");
  const target = targets.find((item) => item.tableId === Number(selected));
  return <form className="mb-5 max-w-xl rounded-lg border border-border bg-card p-5" onSubmit={(event) => {
    event.preventDefault();
    if (target) submit(target);
  }}>
    <h2 className="text-xl font-semibold"><Message text={kind === "transfer" ? "Transfer" : "Merge"} /> <Message text="table" /> {source}</h2>
    <p className="my-3 text-sm text-muted-foreground"><Message text={kind === "transfer"
      ? "Move to an available table. Joined guests keep access and new guests scan the new ordering QR."
      : "Move joined guests to another open session and put this table into cleaning."} /></p>
    {targets.length > 0 ? <Field label="Target table">
      <FieldSelect value={selected} onValueChange={selectedValue => setSelected(selectedValue)} required disabled={busy}>
        <SelectOption value=""><Message text="Choose a table" /></SelectOption>
        {targets.map((item) => <SelectOption key={item.tableId} value={item.tableId}>{item.number} · {item.displayName} · {item.areaName}</SelectOption>)}
      </FieldSelect>
    </Field> : <p className="text-sm"><Message text="No eligible tables are available." /></p>}
    <div className="mt-4 flex gap-2">
      <Button type="submit" disabled={!target || busy}><Message text={kind === "transfer" ? "Transfer session" : "Merge sessions"} /></Button>
      <Button type="button" variant="outline" disabled={busy} onClick={close}><Message text="Cancel" /></Button>
    </div>
  </form>;
}
