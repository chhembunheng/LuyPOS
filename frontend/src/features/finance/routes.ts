export const financeRoutes = {
  expenses: "/expenses", shifts: "/shifts", reports: "/reports", print: "/reports/print",
} as const;

export const reportOptions = [
  ["daily-closing", "Daily closing report", "report.revenue"],
  ["sales", "Sales by period", "report.revenue"],
  ["products", "Product sales", "report.revenue"],
  ["categories", "Category sales", "report.revenue"],
  ["employees", "Cashier collections", "report.revenue"],
  ["payment-methods", "Payment method summary", "report.revenue"],
  ["order-value", "Order value summary", "report.revenue"],
  ["payments", "Payment report", "report.revenue"],
  ["inventory", "Current inventory", "inventory.view"],
  ["low-stock", "Low stock products", "inventory.view"],
  ["movements", "Stock movements", "inventory.view"],
  ["expenses", "Operating expenses", "expense.view"],
  ["expense-categories", "Expenses by category", "expense.view"],
  ["expense-days", "Expenses by day", "expense.view"],
  ["profit", "Profit and loss estimate", "report.profit"],
  ["cancelled", "Cancelled and rejected orders", "order.view"],
  ["refunds", "Refunds", "report.revenue"],
  ["shifts", "Cashier shifts", "shift.view"],
] as const;

export function financeProxyAllows(path: string, method: string) {
  if (method === "GET") return /^(dashboard|expenses|shifts(\/(current|[1-9]\d*))?|reports(\/excel)?)$/.test(path);
  return method === "POST" && /^(expenses(\/[1-9]\d*\/void)?|shifts(\/[1-9]\d*\/(cash|close))?)$/.test(path);
}
