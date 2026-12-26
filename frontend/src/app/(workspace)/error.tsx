"use client";

import { Message } from "@/features/preferences/provider";
import { Button } from "@/components/ui/button";

export default function WorkspaceError({ reset }: { reset: () => void }) {
  return (
    <div className="p-6">
      <h1 className="text-xl font-semibold"><Message text="Workspace unavailable" /></h1>
      <p className="my-3"><Message text="Check your connection and try again." /></p>
      <Button onClick={reset}><Message text="Try again" /></Button>
    </div>
  );
}
