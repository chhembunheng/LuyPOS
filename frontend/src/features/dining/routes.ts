export const guestCookie = "luypos.guest";
export const qrTokenPattern = /^[A-Za-z0-9_-]{32}$/;
export const guestSessionPage = "/table-session";
export const seatingJoinPath = (token: string) => `seatings/${token}/join`;
export const publicMenuPath = (token: string) => `tables/${token}/menu`;
export const orderingQrPermissions = ["table.open", "table.pin", "table.transfer"] as const;
export const orderingQrResource = (sessionId: number) => `table-sessions/${sessionId}/ordering-qr`;

export function diningProxyAllows(path: string, method: string) {
  if (/^(dining-areas|tables)$/.test(path)) return method === "GET" || method === "POST";
  if (/^dining-areas\/[1-9]\d*$/.test(path)) return method === "PUT" || method === "DELETE";
  if (/^tables\/[1-9]\d*$/.test(path)) return ["GET", "PUT", "DELETE"].includes(method);
  if (/^tables\/(areas|[1-9]\d*\/qr(\/png)?)$|^table-sessions\/[1-9]\d*\/(targets|ordering-qr(\/png)?)$/.test(path)) return method === "GET";
  if (/^tables\/[1-9]\d*\/state$/.test(path)) return method === "PUT";
  return /^tables\/[1-9]\d*\/(ready|sessions|qr\/rotate)$|^table-sessions\/[1-9]\d*\/(bill|close|transfer|merge)$/.test(path) &&
    method === "POST";
}
