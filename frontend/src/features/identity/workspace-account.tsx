"use client";

import axios from "axios";
import { ChevronDown, LoaderCircle, LogOut, UserRound } from "lucide-react";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMessages } from "@/features/preferences/provider";
import { getApiErrorMessage } from "@/lib/api-error";

export function WorkspaceAccount({ username }: { username: string }) {
  const t = useMessages();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const initial = Array.from(username.trim())[0]?.toLocaleUpperCase();

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      await axios.post("/api/auth/logout");
      window.location.replace("/login");
    } catch (failure) {
      setError(getApiErrorMessage(failure, t("Unable to sign out. Try again.")));
      setBusy(false);
    }
  }

  return (
    <div className="relative">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" disabled={busy} aria-label={t("Account menu for {name}", { name: username })}
            className="size-10 gap-2 rounded-lg p-1 data-[state=open]:bg-accent sm:w-auto sm:px-2">
            <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-md bg-accent font-semibold text-accent-foreground">
              {busy ? <LoaderCircle className="animate-spin" /> : initial || <UserRound />}
            </span>
            <span className="hidden max-w-24 truncate xl:inline">{username}</span>
            <ChevronDown aria-hidden="true" className="hidden size-3.5 text-muted-foreground sm:block" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48 max-w-[calc(100vw-2rem)]">
          <DropdownMenuLabel className="break-all">{username}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => void signOut()}>
            <LogOut aria-hidden="true" /> {t("Sign out")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {error && <Alert variant="destructive" className="absolute top-full right-0 z-20 mt-2 w-64 border-error-border bg-error-surface text-error">{error}</Alert>}
    </div>
  );
}
