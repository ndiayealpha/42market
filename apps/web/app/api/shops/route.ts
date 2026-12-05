import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

export async function GET() {
  return proxyPublicBackend("/shops");
}
