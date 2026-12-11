import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

export async function GET(request: Request) {
  return proxyPublicBackend(`/products${new URL(request.url).search}`);
}
