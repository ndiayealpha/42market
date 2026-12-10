import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

export async function POST(request: Request) {
  return proxyPublicBackend("/waitlist/unsubscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: await request.text() });
}
