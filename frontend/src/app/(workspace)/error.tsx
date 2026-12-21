"use client";

import { Button } from "@/components/ui/button";

export default function WorkspaceError({ reset }: { reset: () => void }) {
  return (
    <div className="p-6">
      <h1 className="text-xl font-semibold">Workspace unavailable</h1>
      <p className="my-3">Check your connection and try again.</p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
