export const guestCookie = "luypos.guest";
export const qrTokenPattern = /^[A-Za-z0-9_-]{32}$/;
export const guestSessionPage = "/table-session";

export function diningProxyAllows(path: string, method: string) {
  if (/^(dining-areas|tables)$/.test(path)) return method === "GET" || method === "POST";
  if (/^dining-areas\/[1-9]\d*$/.test(path)) return method === "PUT" || method === "DELETE";
  if (/^tables\/[1-9]\d*$/.test(path)) return ["GET", "PUT", "DELETE"].includes(method);
  if (/^tables\/(areas|[1-9]\d*\/qr(\/png)?)$|^table-sessions\/[1-9]\d*\/targets$/.test(path)) return method === "GET";
  if (/^tables\/[1-9]\d*\/state$/.test(path)) return method === "PUT";
  return /^tables\/[1-9]\d*\/(ready|sessions|qr\/rotate)$|^table-sessions\/[1-9]\d*\/(pin|bill|close|transfer|merge)$/.test(path) &&
    method === "POST";
}
