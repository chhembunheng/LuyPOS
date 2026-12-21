export function catalogProxyAllows(path: string, method: string) {
  if (/^(categories|products|modifiers|stations)$/.test(path)) return method === "GET" || method === "POST";
  if (/^(categories|products|modifiers|stations)\/[1-9][0-9]*$/.test(path)) return ["GET", "PUT", "DELETE"].includes(method);
  if (/^products\/(page|options)$|^variants\/products(\/[1-9][0-9]*)?$/.test(path)) return method === "GET";
  if (/^stations\/[1-9][0-9]*\/employees$/.test(path)) return method === "GET" || method === "PUT";
  if (/^variants\/[1-9][0-9]*$/.test(path)) return method === "GET" || method === "POST";
  return /^variants\/[1-9][0-9]*\/[1-9][0-9]*$/.test(path) && ["GET", "PUT", "DELETE"].includes(method);
}
