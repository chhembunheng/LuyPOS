"use client";

import axios from "axios";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { guestRoutes } from "@/features/ordering/routes";
import type { GuestSession } from "./types";

export function GuestStatus({ initial }: { initial: GuestSession }) {
  const [session, setSession] = useState<GuestSession | null>(initial);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let running = true;
    const controller = new AbortController();
    const timer = window.setInterval(async () => {
      try {
        const response = await axios.get<GuestSession>("/api/guest/session", { signal: controller.signal, timeout: 10000 });
        if (running) { setSession(response.data); setNotice(""); }
      } catch (error) {
        if (!running) return;
        if (axios.isAxiosError(error) && error.response?.status === 401) {
          setSession(null);
          setNotice("");
          window.clearInterval(timer);
        } else {
          setNotice("Connection interrupted. Checking again shortly.");
        }
      }
    }, 15000);
    return () => { running = false; controller.abort(); window.clearInterval(timer); };
  }, []);

  async function leave() {
    setBusy(true);
    setNotice("");
    try {
      await axios.post("/api/guest/logout");
      setSession(null);
    } catch {
      setNotice("Unable to leave the table session. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <h1 className="text-3xl font-semibold">{session ? `Table ${session.tableNumber}` : "Table session ended"}</h1>
    {session ? <>
      <p className="mt-2 text-sm text-slate-600">{session.displayName} · {session.areaName}</p>
      <p className="mt-5 rounded-md bg-slate-50 p-3 text-sm font-medium">
        {session.status === "BILL_REQUESTED" ? "Your server has requested the bill." : "You joined this table."}
      </p>
      <Button className="mt-5 w-full" asChild><Link href={guestRoutes.menu}>View menu</Link></Button>
      <Button className="mt-5 w-full" variant="outline" disabled={busy} onClick={leave}>{busy ? "Leaving…" : "Leave table"}</Button>
    </> : <p className="mt-3 text-sm text-slate-600">Scan your table’s QR code and ask staff for its current PIN to join.</p>}
    {notice && <Alert className="mt-3" variant="destructive" role="alert">{notice}</Alert>}
  </>;
}
