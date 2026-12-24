import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

/** Public — every listed shop's running promotions in one call (home + "Bons plans par épiceries"). */
export async function GET(request: Request) {
  return proxyPublicBackend(`/promotions/by-shop${new URL(request.url).search}`);
}
