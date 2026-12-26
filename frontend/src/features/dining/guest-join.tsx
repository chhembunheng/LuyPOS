"use client";

import axios from "axios";
import { LoaderCircle, QrCode } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { guestHref, guestRoutes } from "@/features/ordering/routes";
import { translate, type Locale } from "@/features/preferences/locale";
import { seatingJoinPath } from "./routes";

export function GuestJoin({ token, locale }: { token: string; locale?: Locale }) {
  const router = useRouter();
  const started = useRef(false);
  const [error, setError] = useState("");
  const join = useCallback(async () => {
    setError("");
    try {
      await axios.post(`/api/guest/${seatingJoinPath(token)}`);
      router.replace(locale ? guestHref(guestRoutes.menu, locale) : guestRoutes.menu);
      router.refresh();
    } catch (failure) {
      const status = axios.isAxiosError(failure) ? failure.response?.status : undefined;
      setError(status === 404 ? "This ordering QR has expired. Ask your server for the current code."
        : status === 409 ? "This table has reached its guest limit."
        : status === 429 ? "Too many attempts. Please wait a minute."
        : "Unable to join the table. Please try again.");
    }
  }, [locale, router, token]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void join();
  }, [join]);

  const t = (message: string) => translate(locale ?? "en", message);
  return <section>
    <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-accent text-accent-foreground"><QrCode aria-hidden="true" /></span>
    <h1 className="guest-title text-4xl font-semibold">{t("Table ordering")}</h1>
    {error ? <>
      <Alert className="mt-4" variant="destructive" role="alert">{t(error)}</Alert>
      <Button className="mt-4 min-h-11 rounded-xl" type="button" onClick={() => void join()}>{t("Try again")}</Button>
    </> : <p className="mt-3 flex items-center gap-2 text-muted-foreground" role="status">
      <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />{t("Opening your table…")}
    </p>}
  </section>;
}
