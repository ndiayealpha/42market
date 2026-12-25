import { proxyBackend } from "@/src/lib/backend/authenticated-fetch";
import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

/** A recipe's published reviews, paged (`?cursor=&limit=`). */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return proxyPublicBackend(`/recipes/${encodeURIComponent(slug)}/reviews${new URL(request.url).search}`);
}

/** The signed-in customer's review of the recipe (created, or replaced). */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const body = await request.text();
  return proxyBackend(`/api/v1/recipes/${encodeURIComponent(slug)}/reviews`, { method: "POST", headers: { "Content-Type": "application/json" }, body });
}
