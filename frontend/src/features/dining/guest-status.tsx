"use client";

import axios from "axios";
import { translate, type Locale } from "@/features/preferences/locale";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { guestHref, guestRoutes } from "@/features/ordering/routes";
import type { GuestSession } from "./types";

export function GuestStatus({ initial, locale }: { initial: GuestSession; locale: Locale }) {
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

  const t = (message: string) => translate(locale, message);

  return <>
    <h1 className="guest-title text-4xl font-semibold">{session ? translate(locale, "Table {name}", { name: session.tableNumber }) : t("Table session ended")}</h1>
    {session ? <>
      <p className="mt-2 text-sm text-muted-foreground">{session.displayName} · {session.areaName}</p>
      <p className="mt-5 rounded-2xl bg-accent p-4 text-sm font-semibold text-accent-foreground">
        {t(session.status === "BILL_REQUESTED" ? "Your server has requested the bill." : "You joined this table.")}
      </p>
      <Button className="mt-5 min-h-12 w-full rounded-xl" asChild><Link href={guestHref(guestRoutes.menu, locale)}>{t("View menu")}</Link></Button>
      <Button className="mt-2 min-h-12 w-full rounded-xl" variant="outline" disabled={busy} onClick={leave}>{t(busy ? "Leaving…" : "Leave table")}</Button>
    </> : <p className="mt-3 text-sm text-muted-foreground">{t("Ask your server for this seating’s ordering QR.")}</p>}
    {notice && <Alert className="mt-3" variant="destructive" role="alert">{t(notice)}</Alert>}
  </>;
}
