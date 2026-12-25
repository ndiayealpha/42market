import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

/** Public: the home page's "Offres en cours & Arrivages" rail for a visitor at `lat`/`lng` (optional; apps/api validates the bounds). */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = new URLSearchParams();
  for (const key of ["lat", "lng"]) {
    const value = params.get(key);
    if (value) query.set(key, value);
  }
  return proxyPublicBackend(query.size > 0 ? `/home-promos?${query}` : "/home-promos");
}
