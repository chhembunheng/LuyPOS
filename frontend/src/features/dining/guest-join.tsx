"use client";

import axios from "axios";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api-error";
import { guestHref, guestRoutes } from "@/features/ordering/routes";

export function GuestJoin({ token, khmer }: { token: string; khmer: boolean }) {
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
      router.replace(guestHref(guestRoutes.menu, khmer ? "km" : "en"));
      router.refresh();
    } catch (failure) {
      if (khmer && axios.isAxiosError(failure)) {
        const status = failure.response?.status;
        setError(status === 401 ? "លេខកូដ PIN មិនត្រឹមត្រូវ។" : status === 429
          ? "អ្នកបានសាកល្បងច្រើនដង។ សូមរង់ចាំមួយនាទី។" : "សូមសាកល្បងម្តងទៀត ឬស្នើសុំលេខកូដថ្មីពីបុគ្គលិក។");
      } else {
        setError(getApiErrorMessage(failure, "Unable to join. Try again or ask your server for a new PIN."));
      }
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={submit} className="mt-6 grid gap-4">
    <label htmlFor="table-pin" className="text-sm font-medium">{khmer ? "លេខកូដ PIN ៦ ខ្ទង់" : "Six-digit table PIN"}</label>
    <Input id="table-pin" className="h-14 text-center font-mono text-2xl tracking-[0.35em]" inputMode="numeric"
      type="password" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={pin}
      onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))} disabled={busy} />
    {error && <Alert variant="destructive" role="alert">{error}</Alert>}
    <Button className="h-12" type="submit" disabled={busy || pin.length !== 6}>
      {khmer ? (busy ? "កំពុងភ្ជាប់…" : "ចូលរួមតុ") : (busy ? "Joining…" : "Join table")}
    </Button>
  </form>;
}
