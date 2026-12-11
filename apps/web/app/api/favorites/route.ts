import { proxyBackend } from "@/src/lib/backend/authenticated-fetch";

export async function GET(request: Request) {
  const kind = new URL(request.url).searchParams.get("kind") ?? "product";
  return proxyBackend(`/api/v1/favorites?kind=${encodeURIComponent(kind)}`);
}
