import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

/** Public — whether browser notifications are available, and the server's VAPID public key. */
export async function GET() {
  return proxyPublicBackend("/push/config");
}
