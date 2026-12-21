"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, selectStyle, TextField } from "@/features/catalog/catalog-fields";
import { diningRoutes } from "@/features/identity/access";
import type { AreaOption, DiningTable, QrInfo, SessionTarget } from "./types";

export function TableEditor({ table, areas, busy, save, close }: {
  table?: DiningTable; areas: AreaOption[]; busy: boolean; save: (form: FormData) => void; close: () => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save(new FormData(event.currentTarget));
  }

  return <form className="mb-5 rounded-lg border border-slate-200 bg-white p-5" onSubmit={submit}>
    <h2 className="text-lg font-semibold">{table ? `Edit table ${table.number}` : "Add table"}</h2>
    <fieldset className="mt-4 grid gap-4 sm:grid-cols-2" disabled={busy}>
      <TextField label="Table number" name="number" required maxLength={32}
        pattern="[A-Za-z0-9][A-Za-z0-9_\x2D]{0,31}" defaultValue={table?.number} />
      <TextField label="Display name" name="displayName" required maxLength={120} defaultValue={table?.displayName} />
      <Field label="Dining area"><select name="diningAreaId" className={selectStyle} required defaultValue={table?.diningAreaId ?? ""}>
        <option value="">Choose a dining area</option>
        {table && !areas.some((item) => item.id === table.diningAreaId) && <option value={table.diningAreaId}>{table.areaName}</option>}
        {areas.map((area) => <option key={area.id} value={area.id}>{area.name}</option>)}
      </select></Field>
      <TextField label="Seats" name="seatCapacity" type="number" min={1} max={50} required defaultValue={table?.seatCapacity ?? 4} />
      <label className="flex items-center gap-2 text-sm"><input name="isActive" type="checkbox" defaultChecked={table?.isActive ?? true} /> Active</label>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit">{busy ? "Saving…" : "Save table"}</Button>
        <Button variant="outline" type="button" onClick={close}>Cancel</Button>
      </div>
    </fieldset>
  </form>;
}

export function QrPanel({ info, tableId, close }: { info: QrInfo; tableId: number; close: () => void }) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const image = `/api/restaurant/${diningRoutes.tables.resource}/${tableId}/qr/png`;

  return <section className="mb-5 max-w-xl rounded-lg border border-slate-200 bg-white p-5">
    <div className="dining-qr-print flex flex-col items-center text-center">
      <h2 className="text-xl font-semibold">Table {info.tableNumber}</h2>
      <p className="text-sm">{info.displayName}</p>
      <Image src={image} alt={`Scan for table ${info.tableNumber}`} width={224} height={224}
        unoptimized className="mt-3" onLoad={() => setReady(true)} onError={() => setFailed(true)} />
    </div>
    {failed && <p className="mt-3 text-sm text-red-700" role="alert">Unable to load the QR image.</p>}
    <div className="mt-4 flex flex-wrap justify-center gap-2 print:hidden">
      <Button asChild variant="outline"><a href={`${image}?download=true`} download={`table-${info.tableNumber}.png`}>Download PNG</a></Button>
      <Button type="button" variant="outline" disabled={!ready} onClick={() => window.print()}>Print</Button>
      <Button asChild variant="ghost"><a href={info.url} target="_blank" rel="noreferrer">Open guest page</a></Button>
      <Button type="button" variant="ghost" onClick={close}>Close</Button>
    </div>
  </section>;
}

export function TargetPanel({ kind, source, targets, busy, close, submit }: {
  kind: "transfer" | "merge"; source: string; targets: SessionTarget[]; busy: boolean;
  close: () => void; submit: (target: SessionTarget) => void;
}) {
  const [selected, setSelected] = useState("");
  const target = targets.find((item) => item.tableId === Number(selected));
  return <form className="mb-5 max-w-xl rounded-lg border border-slate-200 bg-white p-5" onSubmit={(event) => {
    event.preventDefault();
    if (target) submit(target);
  }}>
    <h2 className="text-xl font-semibold">{kind === "transfer" ? "Transfer" : "Merge"} table {source}</h2>
    <p className="my-3 text-sm text-slate-600">{kind === "transfer"
      ? "Move the session to an available table. Joined guests keep their access and new guests use a fresh PIN."
      : "Move joined guests to another open session and put this table into cleaning."}</p>
    {targets.length > 0 ? <Field label="Target table">
      <select className={selectStyle} value={selected} onChange={(event) => setSelected(event.target.value)} required disabled={busy}>
        <option value="">Choose a table</option>
        {targets.map((item) => <option key={item.tableId} value={item.tableId}>{item.number} · {item.displayName} · {item.areaName}</option>)}
      </select>
    </Field> : <p className="text-sm">No eligible tables are available.</p>}
    <div className="mt-4 flex gap-2">
      <Button type="submit" disabled={!target || busy}>{kind === "transfer" ? "Transfer session" : "Merge sessions"}</Button>
      <Button type="button" variant="outline" disabled={busy} onClick={close}>Cancel</Button>
    </div>
  </form>;
}
