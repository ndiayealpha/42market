import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

/** A shop's published reviews, paged (`?cursor=&limit=`). */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return proxyPublicBackend(`/shops/${encodeURIComponent(slug)}/reviews${new URL(request.url).search}`);
}
