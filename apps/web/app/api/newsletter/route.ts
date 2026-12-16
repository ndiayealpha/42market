import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

/** Public — the footer "Newsletter Bons Plans" needs no account (double opt-in by e-mail). */
export async function POST(request: Request) {
  return proxyPublicBackend("/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: await request.text() });
}
