"use client";

import axios from "axios";
import { ChevronDown, LoaderCircle, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMessages } from "@/features/preferences/provider";
import { getApiErrorMessage } from "@/lib/api-error";
import { AccountAvatar } from "./account-avatar";
import { accountRoute, avatarSource } from "./account-routes";

export function WorkspaceAccount({ username, displayName, displayNameEn, role, roleEn, avatar }: { username: string; displayName?: string | null; displayNameEn?: string | null; role: string; roleEn?: string | null; avatar?: string | null }) {
  const t = useMessages();
  const name = displayName || displayNameEn || username;
  const secondaryName = displayNameEn && displayNameEn !== name ? displayNameEn : undefined;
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
          <Button type="button" variant="ghost" disabled={busy} aria-label={t("Account menu for {name}", { name })}
            title={t("Account menu for {name}", { name })} className="size-9 gap-2 rounded-lg p-1 focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-offset-0 data-[state=open]:bg-accent 2xl:w-auto 2xl:px-2">
            {busy ? <LoaderCircle className="animate-spin" /> : <AccountAvatar key={avatar ?? "default"} username={name} src={avatarSource(avatar)} className="size-8 rounded-full" />}
            <span className="hidden max-w-24 truncate 2xl:inline">{name}</span>
            <ChevronDown aria-hidden="true" className="hidden size-3.5 text-muted-foreground 2xl:block" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60 max-w-[calc(100vw-2rem)] rounded-xl p-2">
          <DropdownMenuLabel className="flex items-center gap-3 px-2 py-3">
            <AccountAvatar username={name} src={avatarSource(avatar)} className="size-10 rounded-full" />
            <div className="min-w-0 flex-1">
              <p className="break-words font-semibold">{name}</p>
              {secondaryName && <p className="mt-0.5 break-words text-xs font-normal text-muted-foreground">{secondaryName}</p>}
              <Badge variant="secondary" className="mt-1.5 max-w-full border-primary/20 bg-primary/10 text-primary whitespace-normal">
                {t(role)}{roleEn && roleEn !== role ? " · " + roleEn : ""}
              </Badge>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild><Link href={accountRoute}><UserRound aria-hidden="true" />{t("My account")}</Link></DropdownMenuItem>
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
