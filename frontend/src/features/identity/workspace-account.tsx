"use client";

import axios from "axios";
import { ChevronDown, LoaderCircle, LockKeyhole, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMessages } from "@/features/preferences/provider";
import { getApiErrorMessage } from "@/lib/api-error";
import { AccountAvatar } from "./account-avatar";
import { accountRoute, avatarSource } from "./account-routes";

export function WorkspaceAccount({ username, avatar }: { username: string; avatar?: string | null }) {
  const t = useMessages();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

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
            {busy ? <LoaderCircle className="animate-spin" /> : <AccountAvatar key={avatar ?? "default"} username={username} src={avatarSource(avatar)} className="size-8" />}
            <span className="hidden max-w-24 truncate xl:inline">{username}</span>
            <ChevronDown aria-hidden="true" className="hidden size-3.5 text-muted-foreground sm:block" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48 max-w-[calc(100vw-2rem)]">
          <DropdownMenuLabel className="break-all">{username}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild><Link href={accountRoute}><UserRound aria-hidden="true" />{t("My profile")}</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link href={`${accountRoute}#password`}><LockKeyhole aria-hidden="true" />{t("Change password")}</Link></DropdownMenuItem>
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
