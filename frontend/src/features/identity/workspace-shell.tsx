"use client";

import { ChevronRight, PanelLeft, Search, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { activeWorkspace, dashboardRoute, workspaceGroups, type WorkspaceLink } from "./access";
import { SignOut } from "./sign-out";
import { WorkspaceIcon } from "./workspace-icon";

function WorkspaceNav({ links, active, close }: {
  links: WorkspaceLink[];
  active?: string;
  close?: () => void;
}) {
  return <nav aria-label="Workspace" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
    {[undefined, ...workspaceGroups].map(group => {
      const pages = links.filter(link => link.group === group);
      if (!pages.length) return null;
      return <div key={group ?? "Home"}>
        {group && <div className="mb-1.5 pl-2 text-xs font-medium text-slate-600 group-data-[compact=true]:sr-only">{group}</div>}
        <ul className="space-y-0.5">
          {pages.map(({ href, label }) => <li key={href}>
            <Link href={href} onClick={close} title={label} aria-current={href === active ? "page" : undefined}
              className={cn(
                "flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-orange-600 group-data-[compact=true]:justify-center group-data-[compact=true]:px-0",
                href === active ? "bg-[#fff0e5] font-semibold text-[#963a06]" : "text-slate-700 hover:bg-slate-100",
              )}>
              <WorkspaceIcon href={href} className="size-4 shrink-0" />
              <span className="group-data-[compact=true]:sr-only">{label}</span>
            </Link>
          </li>)}
        </ul>
      </div>;
    })}
  </nav>;
}

function WorkspaceBrand({ close }: { close?: () => void }) {
  return <Link href={dashboardRoute} onClick={close} aria-label="LuyPOS home"
    className="flex min-h-[65px] items-center px-5 group-data-[compact=true]:justify-center group-data-[compact=true]:px-0">
    <Image src="/brand/bilingual.svg" alt="LuyPOS — លុយ ភី អូ អេស" width={124} height={44} priority
      className="group-data-[compact=true]:hidden" />
    <Image src="/icon.svg" alt="" width={32} height={32}
      className="hidden rounded-lg group-data-[compact=true]:block" />
  </Link>;
}

export function WorkspaceShell({ links, username, children }: {
  links: WorkspaceLink[];
  username: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const active = activeWorkspace(links, pathname);
  const [compact, setCompact] = useState(false);
  const [query, setQuery] = useState("");
  const menu = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLDialogElement>(null);
  const searchOpener = useRef<HTMLButtonElement>(null);
  const matching = links.filter(link => link.label.toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    function onShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "j" && searchOpener.current && !menu.current?.open) {
        event.preventDefault();
        if (!search.current?.open) searchOpener.current.click();
      }
    }
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  return <div className="flex min-h-dvh bg-[#f9f8f6] text-[#182748]">
    <aside id="workspace-sidebar" data-compact={compact}
      className="group sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-[#e9e5df] bg-white transition-[width] motion-reduce:transition-none data-[compact=true]:w-[64px] lg:flex">
      <WorkspaceBrand />
      <WorkspaceNav links={links} active={active?.href} />
    </aside>

    <dialog ref={menu} aria-label="Workspace menu"
      className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(19rem,90vw)] max-w-none bg-white text-[#182748] shadow-xl backdrop:bg-[#182748]/55">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-[#e9e5df] pr-3">
          <WorkspaceBrand close={() => menu.current?.close()} />
          <Button type="button" variant="ghost" size="icon" aria-label="Close navigation" onClick={() => menu.current?.close()}><X /></Button>
        </div>
        <WorkspaceNav links={links} active={active?.href} close={() => menu.current?.close()} />
      </div>
    </dialog>

    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-2 border-b border-[#e9e5df] bg-white px-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Button type="button" variant="ghost" size="icon" aria-label={compact ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!compact}
            aria-controls="workspace-sidebar" onClick={() => setCompact(!compact)} className="hidden lg:inline-flex"><PanelLeft /></Button>
          <Button type="button" variant="ghost" size="icon" aria-label="Open navigation" aria-haspopup="dialog"
            onClick={() => menu.current?.showModal()} className="lg:hidden"><PanelLeft /></Button>
          <div className="hidden h-4 border-l border-[#e9e5df] sm:block" aria-hidden />
          <div className="flex min-w-0 items-center gap-2 text-sm">
            {active?.group && <><span className="hidden text-slate-600 md:inline">{active.group}</span><ChevronRight className="hidden size-3.5 text-slate-500 md:block" aria-hidden /></>}
            <span className="truncate font-semibold">{active?.label ?? "Workspace"}</span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-4">
          {links.length > 0 && <button ref={searchOpener} type="button" aria-label="Find a page" aria-haspopup="dialog"
            onClick={() => { setQuery(""); search.current?.showModal(); }}
            className="flex h-9 items-center gap-2 rounded-lg border border-[#e9e5df] bg-[#faf9f7] px-2.5 text-sm text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-orange-600">
            <Search aria-hidden className="size-4" /><span className="hidden sm:inline">Find a page</span>
          </button>}
          <span className="hidden max-w-36 truncate text-sm font-medium md:inline" title={username}>{username}</span>
          <SignOut />
        </div>
      </header>
      <main id="workspace-content" className="mx-auto w-full max-w-[96rem] px-4 py-6 sm:px-7 lg:px-8 lg:py-8">
        {children}
      </main>
    </div>

    <dialog ref={search} aria-labelledby="workspace-search-title"
      className="fixed inset-x-0 top-[12dvh] m-0 mx-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-[#e9e5df] bg-white p-4 text-[#182748] shadow-2xl backdrop:bg-[#182748]/55">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="workspace-search-title" className="font-semibold">Find a page</h2>
        <Button type="button" variant="ghost" size="icon" aria-label="Close search" onClick={() => search.current?.close()}><X /></Button>
      </div>
      <input type="search" autoFocus aria-label="Search workspace pages" placeholder="Search workspace pages"
        value={query} onChange={event => setQuery(event.target.value)}
        className="w-full rounded-lg border border-[#dedbd5] px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-orange-600" />
      <ul className="mt-3 max-h-[48dvh] space-y-0.5 overflow-y-auto">
        {matching.map(({ href, label, group }) => <li key={href}>
          <Link href={href} onClick={() => search.current?.close()}
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-[#fff0e5] focus-visible:outline-2 focus-visible:outline-orange-600">
            <WorkspaceIcon href={href} className="size-4" />{label}
            <span className="ml-auto text-xs text-slate-600">{group}</span>
          </Link>
        </li>)}
      </ul>
      {!matching.length && <p role="status" className="px-3 py-4 text-sm text-slate-600">No matching pages.</p>}
    </dialog>
  </div>;
}
