import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

/** Public: the home page's "Offres en cours & Arrivages" rail. */
export async function GET() {
  return proxyPublicBackend("/home-promos");
}
