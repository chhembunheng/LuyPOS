"use client";

import { useRef, useState } from "react";
import { getApiErrorMessage } from "@/lib/api-error";

export function useFinanceAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inProgress = useRef(false);
  const attempt = useRef<{ details: string; key: string } | null>(null);

  function requestKey(details: unknown) {
    const body = JSON.stringify(details);
    if (attempt.current?.details !== body) attempt.current = { details: body, key: crypto.randomUUID() };
    return attempt.current.key;
  }

  async function run(action: () => Promise<void>) {
    if (inProgress.current) return;
    inProgress.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
      attempt.current = null;
    } catch (failure) {
      setError(getApiErrorMessage(failure, "The transaction could not be completed."));
    } finally {
      inProgress.current = false;
      setBusy(false);
    }
  }

  return { busy, error, requestKey, run };
}

