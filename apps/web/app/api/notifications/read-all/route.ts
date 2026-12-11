import { proxyBackend } from "@/src/lib/backend/authenticated-fetch";

export async function POST() {
  return proxyBackend("/api/v1/notifications/read-all", { method: "POST" });
}
