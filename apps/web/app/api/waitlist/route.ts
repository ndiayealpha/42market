import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

/** Public — "Prévenez-moi quand une épicerie ouvre près de chez moi" needs no account (double opt-in by e-mail). */
export async function POST(request: Request) {
  return proxyPublicBackend("/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: await request.text() });
}
