import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

/** Public — running promo count + best discount, optionally for `?shops=a,b` (home figures). */
export async function GET(request: Request) {
  return proxyPublicBackend(`/promotions/figures${new URL(request.url).search}`);
}
