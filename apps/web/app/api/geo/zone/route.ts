import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

/** Public — the launch zone (`{ zone: { slug, name } | null }`) containing a place; apps/api validates the bounds. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = new URLSearchParams({ lat: params.get("lat") ?? "", lng: params.get("lng") ?? "" });
  return proxyPublicBackend(`/geo/zone?${query}`);
}
