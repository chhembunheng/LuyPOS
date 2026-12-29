"use client";

import axios from "axios";
import { useEffect, useState } from "react";
import { Building2 } from "lucide-react";
import { toast } from "sonner";
import { FieldSelect, SelectOption } from "@/components/field-select";
import { useMessages } from "@/features/preferences/provider";
import { getApiErrorMessage } from "@/lib/api-error";

export type BranchOption = { id: number; code: string; name: string };
const branchHeader = "X-LuyPOS-Branch";
const branchChanged = "luypos.branch.changed";

export function BranchSelector({ branches, active }: { branches: BranchOption[]; active: number }) {
  const t = useMessages();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const interceptor = axios.interceptors.request.use(config => {
      if (config.url?.startsWith("/api/restaurant/")) config.headers.set(branchHeader, String(active));
      return config;
    });
    function onBranchChanged(event: StorageEvent) {
      if (event.key === branchChanged) window.location.reload();
    }
    window.addEventListener("storage", onBranchChanged);
    return () => {
      axios.interceptors.request.eject(interceptor);
      window.removeEventListener("storage", onBranchChanged);
    };
  }, [active]);

  async function select(value: string) {
    if (Number(value) === active) return;
    setBusy(true);
    try {
      await axios.post("/api/auth/branch", { branchId: Number(value) });
      try { localStorage.setItem(branchChanged, String(Date.now())); } catch { /* Other tabs can refresh manually. */ }
      window.location.reload();
    } catch (error) {
      toast.error(getApiErrorMessage(error, t("Unable to switch branch.")));
      setBusy(false);
    }
  }

  if (!branches.length) return null;
  return <div className="flex min-w-0 max-w-36 items-center gap-1 sm:max-w-52">
    <Building2 className="hidden size-4 shrink-0 text-muted-foreground sm:block" aria-hidden="true" />
    {branches.length === 1 ? <span className="truncate text-sm font-medium" title={branches[0].name}>{branches[0].name}</span> :
      <FieldSelect value={String(active)} disabled={busy} onValueChange={value => void select(value)} aria-label={t("Branch")}>
        {branches.map(branch => <SelectOption key={branch.id} value={branch.id}>{branch.name}</SelectOption>)}
      </FieldSelect>}
  </div>;
}
