import { proxyBackend } from "@/src/lib/backend/authenticated-fetch";

/**
 * Authenticated — the backend attaches the new épicerie to the applicant's
 * own account (JwtAuthGuard), so the session's access token must be forwarded.
 * The form itself only renders for signed-in visitors.
 */
export async function POST(request: Request) {
  return proxyBackend("/api/v1/merchant-applications", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: await request.text(),
  });
}
