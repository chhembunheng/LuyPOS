"use client";

import axios from "axios";
import { translate, type Locale } from "@/features/preferences/locale";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api-error";
import { guestHref, guestRoutes } from "@/features/ordering/routes";

export function GuestJoin({ token, locale }: { token: string; locale: Locale }) {
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await axios.post(`/api/guest/tables/${token}/join`, { pin });
      router.replace(guestHref(guestRoutes.menu, locale));
      router.refresh();
    } catch (failure) {
      if (locale !== "en" && axios.isAxiosError(failure)) {
        const status = failure.response?.status;
        setError(translate(locale, status === 401 ? "Invalid table PIN." : status === 429
          ? "Too many attempts. Please wait a minute." : "Unable to join. Try again or ask your server for a new PIN."));
      } else {
        setError(getApiErrorMessage(failure, "Unable to join. Try again or ask your server for a new PIN."));
      }
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={submit} className="mt-6 grid gap-4">
    <label htmlFor="table-pin" className="text-sm font-medium">{translate(locale, "Six-digit table PIN")}</label>
    <Input id="table-pin" className="h-14 text-center font-mono text-2xl tracking-[0.35em]" inputMode="numeric"
      type="password" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={pin}
      onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))} disabled={busy} />
    {error && <Alert variant="destructive" role="alert">{error}</Alert>}
    <Button className="h-12" type="submit" disabled={busy || pin.length !== 6}>
      {translate(locale, busy ? "Joining…" : "Join table")}
    </Button>
  </form>;
}
