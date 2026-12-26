"use client";

import { TriangleAlert } from "lucide-react";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useMessages, Message } from "@/features/preferences/provider";

export type ActionConfirmation = {
  title: string;
  description: string;
  label: string;
  confirm: () => void;
};

export function ConfirmActionDialog({ confirmation, busy, error, onClose }: {
  confirmation: ActionConfirmation | null;
  busy: boolean;
  error?: string;
  onClose: () => void;
}) {
  const t = useMessages();
  return (
    <AlertDialog open={confirmation !== null} onOpenChange={open => { if (!open && !busy) onClose(); }}>
      {confirmation && (
        <AlertDialogContent>
          <div className="grid size-10 place-items-center rounded-lg bg-destructive/10 text-destructive">
            <TriangleAlert aria-hidden="true" className="size-5" />
          </div>
          <div className="space-y-1">
            <AlertDialogTitle className="text-lg font-semibold">{t(confirmation.title)}</AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-muted-foreground">{t(confirmation.description)}</AlertDialogDescription>
          </div>
          {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <AlertDialogCancel disabled={busy}><Message text="Cancel" /></AlertDialogCancel>
            <Button type="button" variant="destructive" disabled={busy} onClick={confirmation.confirm}>
              {t(busy ? "Working…" : confirmation.label)}
            </Button>
          </div>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );
}
