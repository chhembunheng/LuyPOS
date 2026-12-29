export const statusDetails = {
  400: { title: "Invalid request", description: "Some request information was invalid. Check the page and try again.", icon: "request", retry: true },
  401: { title: "Sign in required", description: "Your session may have expired. Sign in again to continue.", icon: "lock", retry: false },
  403: { title: "Access denied", description: "You do not have permission to open this page. Contact your administrator if you need access.", icon: "lock", retry: false },
  404: { title: "Page not found", description: "This page may have moved, been removed, or the address may be incorrect.", icon: "search", retry: false },
  405: { title: "Action not allowed", description: "This request is not supported here. Return to your workspace and try a different action.", icon: "request", retry: false },
  408: { title: "Request timed out", description: "The request took too long. Please try again.", icon: "clock", retry: true },
  409: { title: "Request conflict", description: "The information may have changed. Reload the page and try again.", icon: "request", retry: true },
  410: { title: "Page no longer available", description: "This resource is no longer available. Return to your workspace.", icon: "search", retry: false },
  422: { title: "Unable to process request", description: "Check the information provided and try again.", icon: "request", retry: true },
  429: { title: "Too many requests", description: "Please wait a moment before trying again.", icon: "clock", retry: true },
  500: { title: "Something went wrong", description: "LuyPOS encountered an unexpected error. Please try again in a moment.", icon: "server", retry: true },
  502: { title: "Bad gateway", description: "The server could not get a valid response from the restaurant service. Please try again shortly.", icon: "server", retry: true },
  503: { title: "Service temporarily unavailable", description: "The restaurant service is temporarily unavailable. Check your connection and try again shortly.", icon: "connection", retry: true },
  504: { title: "Gateway timeout", description: "The restaurant service took too long to respond. Please try again.", icon: "clock", retry: true },
} as const;

export type ErrorStatus = keyof typeof statusDetails;
export const pagePathHeader = "x-luypos-page-path";

export function errorStatus(value: unknown): ErrorStatus {
  const code = typeof value === "string" || typeof value === "number" ? Number(value) : 500;
  return Number.isInteger(code) && Object.hasOwn(statusDetails, code) ? code as ErrorStatus : 500;
}

export function networkErrorStatus(error: unknown): ErrorStatus {
  return error instanceof Error && error.name === "TimeoutError" ? 504 : 503;
}

export function safeReturnPath(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(value)) return;
  try {
    const target = new URL(value, "https://luypos.local");
    if (target.origin !== "https://luypos.local" || target.pathname.startsWith("//") || /^\/(?:status|api|_next)(?:\/|$)/.test(target.pathname)) return;
    target.searchParams.delete("_rsc");
    return `${target.pathname}${target.search}`;
  } catch { return undefined; }
}

export function statusPagePath(status: unknown, from?: unknown) {
  const path = `/status/${errorStatus(status)}`;
  const returnTo = safeReturnPath(from);
  return returnTo ? `${path}?${new URLSearchParams({ from: returnTo })}` : path;
}
