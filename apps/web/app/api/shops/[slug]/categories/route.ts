import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return proxyPublicBackend(`/shops/${encodeURIComponent(slug)}/categories`);
}
