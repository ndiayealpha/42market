import { proxyBackend } from "@/src/lib/backend/authenticated-fetch";

/** This browser's push subscription, saved for the signed-in user. */
export async function POST(request: Request) {
  // The browser's user agent labels the device on the server ("Chrome sur Android"…).
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const userAgent = request.headers.get("user-agent");
  if (userAgent) headers["User-Agent"] = userAgent;
  return proxyBackend("/api/v1/push/subscriptions", { method: "POST", headers, body: await request.text() });
}

export async function DELETE(request: Request) {
  return proxyBackend("/api/v1/push/subscriptions", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: await request.text() });
}
