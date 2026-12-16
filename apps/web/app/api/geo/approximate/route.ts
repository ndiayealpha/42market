import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

/** Public — a first visit's starting place, guessed by apps/api from the visitor's IP in a local database (the IP goes to no third party). */
export async function GET() {
  return proxyPublicBackend("/geo/approximate");
}
