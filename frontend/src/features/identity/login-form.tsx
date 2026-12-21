"use client";

import axios from "axios";
import { ArrowRight, CircleAlert, Eye, EyeOff, KeyRound, LoaderCircle, UserRound } from "lucide-react";
import Image from "next/image";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PreferencesMenu } from "@/features/preferences/preferences-menu";
import { Message, useMessages } from "@/features/preferences/provider";
import { getApiErrorMessage } from "@/lib/api-error";

export default function LoginPage() {
  const t = useMessages();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    setMessage("");

    try {
      await axios.post("/api/auth/login", { username, password });
      window.localStorage.removeItem("luypos.auth");
      window.location.replace("/dashboard");
    } catch (error) {
      setMessage(getApiErrorMessage(error, t("Unable to connect to the server.")));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-dvh bg-card text-foreground">
      <div className="mx-auto grid min-h-dvh max-w-[112rem] lg:grid-cols-[minmax(25rem,0.84fr)_minmax(0,1fr)]">
        <section aria-labelledby="sign-in-title" className="flex min-h-dvh flex-col px-6 py-7 sm:px-12 sm:py-9 xl:px-16">
          <header className="flex items-center justify-between gap-4">
            <div className="shrink-0">
              <Image src="/brand/bilingual.svg" alt="LuyPOS" width={144} height={51}
                className="brand-logo-light h-auto w-32 sm:w-36" />
              <Image src="/brand/bilingual-reverse.svg" alt="LuyPOS" width={144} height={51}
                className="brand-logo-dark h-auto w-32 sm:w-36" />
            </div>
            <PreferencesMenu showLabel />
          </header>

          <div className="flex flex-1 items-center justify-center py-11 sm:py-14">
            <div className="w-full max-w-[23.5rem]">
              <div className="space-y-3">
                <h1 id="sign-in-title" className="text-4xl leading-tight font-semibold sm:text-[2.75rem]">
                  <Message text="Sign in" />
                </h1>
                <p className="text-sm leading-6 text-muted-foreground">
                  <Message text="Use your LuyPOS staff account." />
                </p>
              </div>

              <form onSubmit={handleSubmit} aria-busy={isSubmitting} className="mt-8 space-y-5">
                <div className="grid gap-2.5">
                  <Label htmlFor="username"><Message text="Username or email" /></Label>
                  <div className="relative">
                    <UserRound aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input id="username" name="username" value={username} onChange={event => setUsername(event.target.value)}
                      autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={100} required
                      aria-describedby={message ? "sign-in-error" : undefined} className="h-12 pl-10 text-base" />
                  </div>
                </div>

                <div className="grid gap-2.5">
                  <Label htmlFor="password"><Message text="Password" /></Label>
                  <div className="relative">
                    <KeyRound aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input id="password" name="password" type={showPassword ? "text" : "password"}
                      value={password} onChange={event => setPassword(event.target.value)}
                      autoComplete="current-password" maxLength={255} required
                      aria-describedby={message ? "sign-in-error" : undefined} className="h-12 pr-13 pl-10 text-base" />
                    <Button type="button" variant="ghost" size="icon" aria-controls="password"
                      aria-label={t(showPassword ? "Hide password" : "Show password")}
                      onClick={() => setShowPassword(previous => !previous)}
                      className="absolute top-1/2 right-1 size-10 -translate-y-1/2 text-muted-foreground focus-visible:ring-offset-0">
                      {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                    </Button>
                  </div>
                </div>

                {message && (
                  <Alert id="sign-in-error" variant="destructive" className="items-start border-error-border bg-error-surface text-error">
                    <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    <span>{message}</span>
                  </Alert>
                )}

                <Button type="submit" disabled={isSubmitting} className="relative h-12 w-full px-11 text-base font-semibold">
                  {isSubmitting && <LoaderCircle aria-hidden="true" className="animate-spin" />}
                  {t(isSubmitting ? "Signing in..." : "Sign in")}
                  {!isSubmitting && <ArrowRight aria-hidden="true" className="absolute right-4" />}
                </Button>
              </form>

              <p className="mt-7 border-t pt-5 text-sm leading-6 text-muted-foreground">
                <Message text="Need an account? Contact your restaurant administrator." />
              </p>
            </div>
          </div>
        </section>

        <aside className="relative my-4 mr-4 hidden min-h-0 overflow-hidden rounded-3xl bg-brand text-brand-foreground lg:flex xl:my-5 xl:mr-5">
          <Image src="/images/restaurant-sign-in.webp" alt="" fill sizes="(min-width: 1024px) 55vw, 1px"
            className="object-cover object-[center_48%]" />
          <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-black/85 via-black/10 to-transparent" />
          <div className="relative mt-auto max-w-lg px-9 pt-24 pb-10 xl:px-12 xl:pb-12">
            <p className="text-4xl leading-tight font-semibold xl:text-5xl">
              <Message text="Restaurant point of sale" />
            </p>
            <p className="mt-3 max-w-sm text-sm leading-6 text-brand-foreground/85">
              <Message text="Manage orders, tables, and payments from one workspace." />
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
