import { proxyBackend } from "@/src/lib/backend/authenticated-fetch";

export async function GET() {
  return proxyBackend("/api/v1/account/settings");
}
