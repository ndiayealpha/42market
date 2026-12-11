import { proxyBackend } from "@/src/lib/backend/authenticated-fetch";

export async function GET(request: Request) {
  const search = new URL(request.url).searchParams.toString();
  return proxyBackend(`/api/v1/notifications/counts${search ? `?${search}` : ""}`);
}
