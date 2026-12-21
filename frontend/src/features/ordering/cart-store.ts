"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { parseCart, type Cart } from "./cart-model";

const cartEvent = "luypos:cart-changed";

function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(cartEvent, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(cartEvent, listener);
  };
}

function read(key: string) {
  try { return localStorage.getItem(key) ?? ""; }
  catch { return ""; }
}

export function useCart(cartKey: string) {
  const key = `luypos.cart.${cartKey}`;
  const snapshot = useSyncExternalStore(subscribe, () => read(key), () => "");
  const cart = useMemo(() => parseCart(snapshot), [snapshot]);
  const update = useCallback((modify: (current: Cart) => Cart) => {
    const next = modify(parseCart(read(key)));
    if (next.items.length || next.attempt) localStorage.setItem(key, JSON.stringify(next));
    else localStorage.removeItem(key);
    window.dispatchEvent(new Event(cartEvent));
    return next;
  }, [key]);

  return { cart, update };
}
