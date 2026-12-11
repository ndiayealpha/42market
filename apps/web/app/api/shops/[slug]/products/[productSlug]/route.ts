import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string; productSlug: string }> }) {
  const { slug, productSlug } = await params;
  return proxyPublicBackend(`/shops/${encodeURIComponent(slug)}/products/${encodeURIComponent(productSlug)}`);
}
