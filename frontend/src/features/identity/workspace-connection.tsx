"use client";

import { Wifi, WifiOff, CircleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useMessages } from "@/features/preferences/provider";
import { connectionState } from "./workspace-navbar";

export function WorkspaceConnection() {
  const t = useMessages();
  const [state, setState] = useState<"checking" | "online" | "offline" | "session">("checking");

  useEffect(() => {
    let controller: AbortController | null = null;
    let stopped = false;
    async function check() {
      if (controller || stopped) return;
      if (!navigator.onLine) { setState("offline"); return; }
      const request = new AbortController();
      controller = request;
      try {
        const response = await fetch("/api/auth/connection", { cache: "no-store", signal: request.signal });
        if (!stopped && !request.signal.aborted) setState(connectionState(response.status));
      } catch {
        if (!stopped && !request.signal.aborted) setState("offline");
      } finally { if (controller === request) controller = null; }
    }
    function offline() { controller?.abort(); controller = null; setState("offline"); }
    const initial = window.setTimeout(() => void check(), 0);
    const timer = window.setInterval(() => void check(), 15000);
    window.addEventListener("online", check);
    window.addEventListener("offline", offline);
    window.addEventListener("focus", check);
    return () => {
      stopped = true;
      controller?.abort();
      window.clearTimeout(initial);
      window.clearInterval(timer);
      window.removeEventListener("online", check);
      window.removeEventListener("offline", offline);
      window.removeEventListener("focus", check);
    };
  }, []);

  const label = t(state === "online" ? "Connected" : state === "offline" ? "Offline" : state === "session" ? "Sign in required" : "Checking connection");
  const Icon = state === "offline" ? WifiOff : state === "session" ? CircleAlert : Wifi;
  return <div role="status" aria-label={label} title={label} className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${state === "online" ? "text-emerald-600 dark:text-emerald-400" : state === "checking" ? "text-muted-foreground" : "text-destructive"}`}>
    <Icon aria-hidden="true" className="size-[19px]" />
  </div>;
}
