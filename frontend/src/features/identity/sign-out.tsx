"use client";

import axios from "axios";
import { LogOut } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/api-error";

export function SignOut() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      await axios.post("/api/auth/logout");
      window.location.replace("/login");
    } catch (failure) {
      setError(getApiErrorMessage(failure, "Unable to sign out. Try again."));
      setBusy(false);
    }
  }

  return (
    <div>
      <Button variant="outline" size="sm" disabled={busy} onClick={signOut}><LogOut aria-hidden /> Sign out</Button>
      {error && <p role="alert" className="mt-2 text-sm">{error}</p>}
    </div>
  );
}
