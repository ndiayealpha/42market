import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

/** Public: impressions and clicks of the home rail's blocks (a batch of up to 20; apps/api validates it). No session, nothing personal is kept. */
export async function POST(request: Request) {
  return proxyPublicBackend("/home-promos/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: await request.text() });
}
