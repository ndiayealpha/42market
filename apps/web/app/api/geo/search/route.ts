import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

/** Public — the location picker's place search (apps/api asks the national address register; the visitor's IP is never forwarded to it). */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  return proxyPublicBackend(`/geo/search?q=${encodeURIComponent(q)}`);
}
