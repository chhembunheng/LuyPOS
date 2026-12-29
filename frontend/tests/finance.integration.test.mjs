import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import ExcelJS from "exceljs";
import { can } from "../src/features/identity/access.ts";
import { financeProxyAllows, reportOptions } from "../src/features/finance/routes.ts";

test("finance routes and inactive production grants preserve workspace access boundaries", () => {
  const owner = { id: 1, role: "OWNER", username: "owner", permissions: [] };
  assert.equal(can(owner, "shift.view"), false);
  assert.equal(can({ ...owner, permissions: ["shift.view"] }, "shift.view"), true);
  assert.equal(financeProxyAllows("reports/excel", "GET"), true);
  assert.equal(financeProxyAllows("reports/excel", "POST"), false);
  assert.equal(financeProxyAllows("shifts/7/close", "POST"), true);
  assert.equal(financeProxyAllows("shifts/7/close", "GET"), false);
  assert.equal(financeProxyAllows("expenses/7/void", "DELETE"), false);
});

test("expanded reports advertise their underlying capabilities", () => {
  const permissions = Object.fromEntries(reportOptions.map(([kind, , permission]) => [kind, permission]));
  assert.equal(new Set(reportOptions.map(([kind]) => kind)).size, reportOptions.length);
  assert.equal(permissions["payment-methods"], "report.revenue");
  assert.equal(permissions["order-value"], "report.revenue");
  assert.equal(permissions["expense-categories"], "expense.view");
  assert.equal(permissions["expense-days"], "expense.view");
  assert.equal(permissions["low-stock"], "inventory.view");
});

const origin = process.env.LUYPOS_FRONTEND_TEST_ORIGIN;
const username = process.env.LUYPOS_FRONTEND_TEST_OWNER;
const password = process.env.LUYPOS_FRONTEND_TEST_PASSWORD;

test("cashier reconciles a drawer and opens reports with Excel and printable output", {
  skip: !origin || !username || !password ? "Start a disposable frontend and API first." : false,
  timeout: 40000,
}, async () => {
  const request = (path, method = "GET", body, cookie) => fetch(new URL(path, origin), {
    method, redirect: "manual",
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(method !== "GET" ? { Origin: origin, "Content-Type": "application/json" } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  async function post(path, body, cookie) {
    const response = await request(path, "POST", body, cookie);
    assert.equal(response.status, 200, path + ": " + await response.clone().text());
    return response;
  }
  const login = await post("/api/auth/login", { username, password });
  const owner = login.headers.get("set-cookie").split(";")[0];
  const api = "/api/restaurant/";
  const shift = await (await post(api + "shifts", { requestKey: randomUUID(), openingUsd: 25, openingKhr: 4000 }, owner)).json();
  const reason = "Electricity " + randomUUID().slice(0, 8);
  await post(api + "expenses", { requestKey: randomUUID(), category: "ELECTRICITY", currency: "USD", amount: 4, description: reason, fromDrawer: true }, owner);
  const closed = await (await post(api + "shifts/" + shift.id + "/close", { actualUsd: 20, actualKhr: 4000 }, owner)).json();
  const usd = closed.cash.find(row => row.currency === "USD");
  assert.equal(usd.expected, 21);
  assert.equal(usd.difference, -1);
  assert.match(await (await request("/expenses", "GET", undefined, owner)).text(), new RegExp(reason));
  assert.match(await (await request("/shifts", "GET", undefined, owner)).text(), /Shift history/);
  const reports = await request("/reports?kind=expenses", "GET", undefined, owner);
  assert.equal(reports.status, 200);
  assert.match(await reports.text(), /Download Excel/);
  const workbook = await request(api + "reports/excel?kind=expenses", "GET", undefined, owner);
  assert.equal(workbook.status, 200);
  assert.match(workbook.headers.get("content-disposition"), /\.xlsx/);
  const spreadsheet = new ExcelJS.Workbook();
  await spreadsheet.xlsx.load(await workbook.arrayBuffer());
  const rows = spreadsheet.worksheets[0].getSheetValues();
  const expense = rows.find(row => row?.includes(reason));
  assert.ok(expense, "The Excel report includes the expense description.");
  assert.ok(expense.includes(4), "The exported expense amount remains a number.");
  const printable = await request("/reports/print?kind=expenses", "GET", undefined, owner);
  assert.equal(printable.status, 200);
  assert.match(await printable.text(), new RegExp(reason));
  const khmerReport = await request("/reports/print?kind=expenses", "GET", undefined, owner + "; luypos-locale=km");
  assert.equal(khmerReport.status, 200);
  assert.match(await khmerReport.text(), /<th[^>]*>ចំនួនទឹកប្រាក់<\/th>/);
  const metrics = await request(api + "dashboard", "GET", undefined, owner);
  assert.ok((await metrics.json()).expenses.some(item => item.currency === "USD" && item.amount >= 4));
});


test("every report shown to the development owner loads for viewing, printing and Excel export", {
  skip: !origin || !username || !password ? "Start a disposable frontend and API first." : false,
  timeout: 60000,
}, async () => {
  const login = await fetch(new URL("/api/auth/login", origin), { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const read = path => fetch(new URL(path, origin), { redirect: "manual", headers: { Cookie: cookie } });
  for (const [kind, label] of reportOptions) {
    const query = new URLSearchParams({ kind, group: "week" });
    const [page, print, excel] = await Promise.all([read(`/reports?${query}`), read(`/reports/print?${query}`), read(`/api/restaurant/reports/excel?${query}`)]);
    assert.equal(page.status, 200, `${label} page`);
    assert.equal(print.status, 200, `${label} print`);
    assert.equal(excel.status, 200, `${label} Excel`);
    assert.match(excel.headers.get("content-type") ?? "", /spreadsheetml/);
    assert.match(excel.headers.get("content-disposition") ?? "", /\.xlsx/);
  }
});
