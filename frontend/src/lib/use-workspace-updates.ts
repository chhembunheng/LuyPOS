"use client";

import { HubConnectionBuilder, HttpTransportType, LogLevel } from "@microsoft/signalr";
import { useEffect, useEffectEvent } from "react";

export function useWorkspaceUpdates(audience: "guest" | "staff", refresh: () => void) {
  const changed = useEffectEvent(refresh);
  useEffect(() => {
    let stopped = false;
    let retry: number | undefined;
    let timer: number | undefined;
    const connection = new HubConnectionBuilder()
      .withUrl(`/api/live/${audience}`, { transport: HttpTransportType.LongPolling })
      .configureLogging(LogLevel.None)
      .withAutomaticReconnect()
      .build();

    function schedule() {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { if (!stopped) changed(); }, 150);
    }

    async function start() {
      if (stopped) return;
      try {
        await connection.start();
        schedule();
      } catch {
        if (!stopped) retry = window.setTimeout(start, 10000);
      }
    }
    connection.on("WorkspaceChanged", schedule);
    connection.onreconnected(schedule);
    connection.onclose(() => { if (!stopped) retry = window.setTimeout(start, 10000); });
    void start();
    return () => {
      stopped = true;
      window.clearTimeout(retry);
      window.clearTimeout(timer);
      void connection.stop().catch(() => undefined);
    };
  }, [audience]);
}
