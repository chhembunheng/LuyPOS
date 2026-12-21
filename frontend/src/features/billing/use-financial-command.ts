"use client";

import axios from "axios";
import { useSyncExternalStore } from "react";
import type { PaymentResult, RefundResult } from "./types";
import { restaurantApi } from "./routes";

type Command = { path: string; body: { requestKey: string } & Record<string, unknown> };
const eventName = "luypos-financial-command";

function subscribe(listener: () => void) {
  window.addEventListener(eventName, listener);
  return () => window.removeEventListener(eventName, listener);
}

export function useFinancialCommand(employee: number, invoice: number) {
  const storageKey = `luypos.billing.command.${employee}.${invoice}`;
  const stored = useSyncExternalStore(subscribe, () => window.sessionStorage.getItem(storageKey), () => null);
  const pending: Command | null = stored ? JSON.parse(stored) : null;

  async function send(command: Command): Promise<PaymentResult | RefundResult> {
    window.sessionStorage.setItem(storageKey, JSON.stringify(command));
    window.dispatchEvent(new Event(eventName));
    try {
      const result = await axios.post<PaymentResult | RefundResult>(restaurantApi(command.path), command.body, { timeout: 15000 });
      window.sessionStorage.removeItem(storageKey);
      return result.data;
    } catch (failure) {
      const status = axios.isAxiosError(failure) ? failure.response?.status : undefined;
      if (status && status >= 400 && status < 500 && ![401, 403, 408, 429].includes(status))
        window.sessionStorage.removeItem(storageKey);
      throw failure;
    } finally {
      window.dispatchEvent(new Event(eventName));
    }
  }

  return { pending, send };
}

