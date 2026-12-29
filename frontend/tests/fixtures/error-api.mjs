import { createServer } from "node:http";

// Disposable upstream for status-page integration tests. It never connects to the real API.
createServer((request, response) => {
  const url = new URL(request.url, "http://localhost");
  const token = request.headers.authorization?.replace("Bearer ", "") ?? "";
  const json = (status, data) => { response.writeHead(status, { "Content-Type": "application/json" }); response.end(JSON.stringify(data)); };
  if (url.pathname === "/api/auth/me") return json(200, { id: 1, username: "error-test", role: "OWNER", permissions: ["product.view"] });
  if (url.pathname === "/api/workspace/menu") return json(200, []);
  if (url.pathname.startsWith("/api/products/")) {
    if (token === "disconnect") return request.socket.destroy();
    if (token === "timeout") return setTimeout(() => json(200, {}), 12000);
    const status = Number(token.replace("status-", ""));
    return json(Number.isInteger(status) && status >= 400 && status <= 599 ? status : 500, { title: "Private upstream detail" });
  }
  return json(404, { title: "Not found" });
}).listen(4000, "127.0.0.1");
