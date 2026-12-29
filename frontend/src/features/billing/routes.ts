export const posRoute = "/pos";
export const invoiceRoute = "/invoices";
export const waiterRoute = "/waiter";
export const invoicePage = (id: number) => `${invoiceRoute}/${id}`;
export const receiptPage = (id: number, payment?: number) =>
  `${invoicePage(id)}/receipt${payment ? `?payment=${payment}` : ""}`;
export const ticketPage = (order: number, station: number, queue: string) =>
  `/preparation-ticket/${order}?station=${station}&queue=${queue}`;

export const billingApi = {
  invoices: "invoices",
  session: (id: number) => `invoices/sessions/${id}`,
  invoice: (id: number) => `invoices/${id}`,
  payments: (id: number) => `invoices/${id}/payments`,
  refund: (id: number, paymentId: number) => `invoices/${id}/payments/${paymentId}/refunds`,
  refundQuote: (id: number, paymentId: number) => `invoices/${id}/payments/${paymentId}/refund-quote`,
  checkout: (id: number) => `invoices/${id}/checkout`,
  menu: (id: number) => `pos/sessions/${id}/menu`,
  quote: (id: number) => `pos/sessions/${id}/quote`,
  order: (id: number) => `pos/sessions/${id}/orders`,
  product: (id: number) => `pos/products/${id}`,
  draft: (id: number) => `pos/orders/${id}/draft`,
  takeaways: "pos/takeaways",
};

export const restaurantApi = (path: string) => `/api/restaurant/${path}`;

export function billingProxyAllows(path: string, method: string) {
  if (path === billingApi.takeaways) return method === "GET" || method === "POST";
  const id = "[1-9][0-9]*";
  if (method === "GET") return path === "invoices" || new RegExp(
    `^(invoices/(sessions/${id}|${id}(/payments/${id}/refund-quote)?)|pos/(sessions/${id}/menu|products/${id}|orders/${id}/draft))$`).test(path);
  return method === "POST" && new RegExp(
    `^(invoices/(sessions/${id}|${id}/(payments(/${id}/refunds)?|checkout))|pos/sessions/${id}/(quote|orders))$`).test(path);
}

