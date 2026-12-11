import { proxyBackend } from "@/src/lib/backend/authenticated-fetch";

export async function PATCH(request: Request) {
  const body = await request.text();
  return proxyBackend("/api/v1/account/notification-preferences", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body,
  });
}
