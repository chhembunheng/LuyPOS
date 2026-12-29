"use client";

import axios from "axios";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { guestSessionPage } from "@/features/dining/routes";
import { useWorkspaceUpdates } from "@/lib/use-workspace-updates";

export function useGuestData<T>(path: string, initial: T) {
  const [current, setCurrent] = useState<{ path: string; data: T }>();
  const router = useRouter();

  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await axios.get<T>(path, { signal, timeout: 8000 });
      if (!signal?.aborted) setCurrent({ path, data: response.data });
    } catch (error) {
      if (!signal?.aborted && axios.isAxiosError(error) && error.response?.status === 401) router.replace(guestSessionPage);
    }
  }, [path, router]);

  useWorkspaceUpdates("guest", () => void refresh());
  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    const id = window.setInterval(() => void refresh(controller.signal), 12000);
    return () => { controller.abort(); window.clearInterval(id); };
  }, [refresh]);

  return { data: current?.path === path ? current.data : initial, replace: (data: T) => setCurrent({ path, data }) };
}
