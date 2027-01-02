export const guestRoutes = { menu: "/menu", cart: "/cart", orders: "/my-orders", bill: "/table-bill", service: "/service" } as const;
export type GuestLocale = import("../preferences/locale").Locale;

export function guestHref(path: string, lang: GuestLocale, query?: URLSearchParams) {
  const params = new URLSearchParams(query);
  params.set("lang", lang);
  return `${path}?${params}`;
}

export function tableQuery(tableQr?: string, query?: URLSearchParams) {
  const params = new URLSearchParams(query);
  if (tableQr) params.set("tableQr", tableQr);
  return params;
}

export function guestOrderPath(tableQr?: string) {
  return tableQr ? `tables/${tableQr}/orders` : "orders";
}

export function guestOrderingAllows(path: string, method: string) {
  if (["ordering", "menu", "orders", "bill", "service-requests"].includes(path) && method === "GET") return true;
  if (/^orders\/[1-9]\d*\/again$/.test(path)) return method === "GET";
  if (/^menu\/products\/[1-9]\d*$/.test(path)) return method === "GET";
  return ["orders", "orders/quote", "bill/request", "bill/cancel", "service-requests"].includes(path) && method === "POST";
}

export function staffOrderingAllows(path: string, method: string) {
  if (/^orders(\/(ready|[1-9]\d*(\/history)?))?$|^preparation\/(kitchen|bar)$|^service-requests$/.test(path)) return method === "GET";
  return method === "POST" && (/^orders\/[1-9]\d*\/(reject|confirm|cancel|items\/[1-9]\d*\/(cancel|serve))$/.test(path) ||
    /^preparation\/(kitchen|bar)\/stations\/[1-9]\d*\/(items\/[1-9]\d*\/(prepare|ready)|orders\/[1-9]\d*\/ready)$/.test(path) ||
    /^service-requests\/[1-9]\d*\/(acknowledge|complete|cancel)$/.test(path));
}
