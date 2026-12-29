"use client";

import { ArrowLeft, ArrowRight, Clock3, FileWarning, Globe, House, LockKeyhole, RefreshCw, Search, ServerCrash, WifiOff, type LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PreferencesMenu } from "@/features/preferences/preferences-menu";
import { useMessages, usePreferences } from "@/features/preferences/provider";
import { languageNames, locales } from "@/features/preferences/locale";
import { statusDetails, type ErrorStatus } from "./status";

const icons: Record<string, LucideIcon> = { request: FileWarning, lock: LockKeyhole, search: Search, clock: Clock3, server: ServerCrash, connection: WifiOff };

export function StatusScreen({ status, returnTo, refresh = false, embedded = false }: { status: ErrorStatus; returnTo?: string; refresh?: boolean; embedded?: boolean }) {
  const t = useMessages();
  const { locale, setLocale } = usePreferences();
  const detail = statusDetails[status];
  const Icon = icons[detail.icon];
  const canRetry = detail.retry && (returnTo || refresh);
  const guest = returnTo && /^\/(?:menu|cart|my-orders|table-bill|table-session|service|q|order)(?:\/|\?|$)/.test(returnTo);
  const home = guest ? "/table-session" : "/dashboard";
  const homeLabel = guest ? "Table session" : "Go to dashboard";
  const Content = embedded ? "div" : "main";
  return <div className={embedded ? "flex min-h-[70dvh] flex-col text-foreground" : "flex min-h-[100dvh] flex-1 flex-col bg-background text-foreground"} data-error-status={status}>
    {!embedded && <header className="border-b border-border bg-card">
      <div className="mx-auto flex min-h-18 max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
        <Link href={home} aria-label={t("LuyPOS home")} className="flex shrink-0 items-center gap-3">
          <Image src="/icon.svg" alt="" width={36} height={36} className="rounded-lg" />
          <span className="text-lg font-semibold tracking-tight">LuyPOS</span>
        </Link>
        <PreferencesMenu showLabel />
      </div>
    </header>}
    <Content className="flex flex-1 items-center justify-center px-5 py-10 sm:py-16">
      <section className="w-full max-w-2xl overflow-hidden rounded-3xl border border-border bg-card shadow-sm" aria-labelledby="status-title">
        <div className="relative isolate flex min-h-44 items-center justify-center overflow-hidden border-b border-border bg-brand px-6 py-8 text-brand-foreground sm:min-h-52">
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(255,156,99,0.16),transparent_70%)]" />
          <span aria-hidden="true" className="absolute -right-14 -top-20 size-64 rounded-full border border-brand-foreground/10" />
          <span aria-hidden="true" className="absolute -bottom-24 -left-16 size-64 rounded-full border border-brand-foreground/10" />
          <div className="flex items-center gap-5 sm:gap-8">
            <div className="grid size-17 shrink-0 place-items-center rounded-2xl border border-brand-foreground/15 bg-brand-foreground/10 sm:size-22"><Icon aria-hidden="true" className="size-8 text-brand-accent sm:size-11" /></div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-muted">{t("Status code")}</p>
              <p className="text-6xl leading-none font-bold tracking-tight text-brand-accent sm:text-7xl" lang="en">{status}</p>
            </div>
          </div>
        </div>
        <div className="space-y-6 px-6 py-8 text-center sm:px-12 sm:py-10">
          <div className="space-y-3">
            <h1 id="status-title" className="text-2xl leading-tight font-semibold tracking-tight sm:text-3xl">{t(detail.title)}</h1>
            <p className="mx-auto max-w-md text-sm leading-7 text-muted-foreground sm:text-base">{t(detail.description)}</p>
          </div>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            {status === 401 ? <Button asChild className="min-h-11"><Link href={guest ? home : "/login"}>{t(guest ? homeLabel : "Sign in")}<ArrowRight aria-hidden="true" /></Link></Button> : canRetry ? (
              returnTo ? <Button asChild className="min-h-11"><a href={returnTo}><RefreshCw aria-hidden="true" />{t("Try again")}</a></Button> :
                <Button className="min-h-11" onClick={() => window.location.reload()}><RefreshCw aria-hidden="true" />{t("Try again")}</Button>
            ) : <Button asChild className="min-h-11"><Link href={home}><House aria-hidden="true" />{t(homeLabel)}</Link></Button>}
            {status !== 401 && canRetry && <Button variant="outline" asChild className="min-h-11"><Link href={home}><House aria-hidden="true" />{t(homeLabel)}</Link></Button>}
            {status !== 401 && !canRetry && <Button variant="outline" className="min-h-11" onClick={() => window.history.back()}><ArrowLeft aria-hidden="true" />{t("Go back")}</Button>}
          </div>
        </div>
        <footer className="flex flex-wrap items-center justify-center gap-2 border-t border-border bg-muted/35 px-4 py-4">
          <Globe aria-hidden="true" className="mr-1 size-4 text-muted-foreground" />
          {locales.map(language => <Button key={language} lang={language} size="sm" variant={locale === language ? "secondary" : "ghost"} aria-pressed={locale === language} onClick={() => setLocale(language)}>{languageNames[language]}</Button>)}
        </footer>
      </section>
    </Content>
  </div>;
}
