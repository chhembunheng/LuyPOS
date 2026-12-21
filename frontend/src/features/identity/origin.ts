export function isSameOrigin(request: Request, appOrigin?: string) {
  const value = request.headers.get("origin");
  if (!value) return false;

  try {
    const origin = new URL(value);
    if (appOrigin) return origin.origin === new URL(appOrigin).origin;
    const host = request.headers.get("host") ?? new URL(request.url).host;
    return (origin.protocol === "http:" || origin.protocol === "https:") && origin.host === host;
  } catch {
    return false;
  }
}
