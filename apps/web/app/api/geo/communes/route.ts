import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

/** Public — town ↔ postal code lookup for the forms (apps/api asks geo.api.gouv.fr; the visitor's IP is never forwarded to it). */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = new URLSearchParams();
  const postalCode = params.get("postalCode");
  const name = params.get("name");
  if (postalCode) query.set("postalCode", postalCode);
  if (name) query.set("name", name);
  return proxyPublicBackend(`/geo/communes?${query}`);
}
