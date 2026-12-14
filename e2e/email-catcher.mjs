// Stands in for Brevo's email API during end-to-end tests (see
// playwright.config.ts), so tests can read the codes they need and no real
// email is ever sent. Keeps messages in memory only.
import { createServer } from "node:http";

const port = Number(process.env.EMAIL_CATCHER_PORT ?? 3101);
const messages = [];

createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${port}`);
  if (req.method === "POST" && url.pathname === "/v3/smtp/email") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const message = JSON.parse(body);
      for (const { email } of message.to ?? []) {
        messages.push({ to: email.toLowerCase(), subject: message.subject, text: message.textContent });
      }
      res.writeHead(201, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ messageId: `e2e-${messages.length}` }));
    });
    return;
  }
  if (req.method === "GET" && url.pathname === "/emails") {
    const to = (url.searchParams.get("to") ?? "").toLowerCase();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(messages.filter((m) => m.to === to)));
    return;
  }
  if (url.pathname === "/health") {
    res.writeHead(200).end("ok");
    return;
  }
  res.writeHead(404).end();
}).listen(port);
