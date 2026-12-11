import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

/** Public recipes listing (`?region=&q=&sort=&slugs=&cursor=&limit=` passed through). */
export async function GET(request: Request) {
  return proxyPublicBackend(`/recipes${new URL(request.url).search}`);
}
