import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return proxyPublicBackend(`/shops/${encodeURIComponent(slug)}/best-sellers${new URL(request.url).search}`);
}
