import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { searchSources, notificationSources, pendingServiceCount, orderSearchPath, tableSearchPath, waitingMinutes, connectionState } from "../src/features/identity/workspace-navbar.ts";

const links = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/pos", label: "Cashier POS" },
  { href: "/tables", label: "Tables" },
  { href: "/orders", label: "Orders" },
  { href: "/waiter", label: "Waiter" },
  { href: "/kitchen", label: "Kitchen" },
  { href: "/invoices", label: "Invoices" },
];

test("quick search only queries permitted record sources and opens exact record filters", () => {
  assert.deepEqual(searchSources(links), { tables: true, orders: true, invoices: true });
  assert.deepEqual(searchSources([{ href: "/tables", label: "Tables" }]), { tables: true, orders: false, invoices: false });
  assert.deepEqual(searchSources([]), { tables: false, orders: false, invoices: false });
  assert.equal(orderSearchPath("#000012"), "/orders?search=%23000012");
  assert.equal(tableSearchPath("A-10"), "/tables?search=A-10");
});

test("notification waiting time and connection states distinguish active and disconnected sessions", () => {
  assert.equal(waitingMinutes("2026-01-01T00:00:00Z", Date.parse("2026-01-01T00:05:59Z")), 5);
  assert.equal(waitingMinutes("2026-01-01T00:01:00Z", Date.parse("2026-01-01T00:00:00Z")), 0);
  assert.equal(connectionState(204), "online");
  assert.equal(connectionState(401), "session");
  assert.equal(connectionState(503), "offline");
});
test("notification sources only include visible and permitted destinations", () => {
  assert.deepEqual(notificationSources(links), { orders: true, service: true });
  assert.deepEqual(notificationSources(links.filter(link => link.href === "/orders")), { orders: true, service: false });
  assert.deepEqual(notificationSources([]), { orders: false, service: false });
  assert.equal(pendingServiceCount([{ status: "PENDING" }, { status: "ACKNOWLEDGED" }, { status: "CANCELLED" }, { status: "PENDING" }]), 2);
});

test("account menu offers only My account and Sign out", async () => {
  const [account, login] = await Promise.all([
    readFile(new URL("../src/features/identity/workspace-account.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/features/identity/login-form.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(account, /My account/);
  assert.doesNotMatch(account, /Change password|#password/);
  assert.equal((account.match(/<DropdownMenuItem\b/g) ?? []).length, 2);
  assert.match(account, /secondaryName/);
  assert.match(account, /rounded-full/);
  assert.doesNotMatch(account, /@\{username\}/);
  assert.match(account, /Sign out/);
  assert.doesNotMatch(account, /Lock screen|lockScreenPath/);
  assert.doesNotMatch(login, /Screen locked|locked \?/);
  assert.match(login, /window\.location\.replace\("\/dashboard"\)/);
});

test("workspace navbar controls use a clean borderless layout and compact focus rings", async () => {
  const source = name => readFile(new URL(`../src/features/identity/${name}.tsx`, import.meta.url), "utf8");
  const [shell, search, account, connection] = await Promise.all([source("workspace-shell"), source("workspace-search"), source("workspace-account"), source("workspace-connection")]);
  assert.doesNotMatch(shell.match(/<header[^>]+>/)[0], /border-b|shadow/);
  assert.doesNotMatch(search.match(/className="size-9 shrink-0 gap-2[^\"]+"/)[0], /border/);
  assert.doesNotMatch(shell, /h-6 w-px bg-border/);
  assert.match(account, /focus-visible:ring-inset focus-visible:ring-offset-0/);
  assert.match(connection, /role="status" aria-label=\{label\} title=\{label\}/);
});
