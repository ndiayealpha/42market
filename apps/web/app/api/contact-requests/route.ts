import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

/** Public — "Contactez-nous" needs no account; apps/api saves the message and emails the team. */
export async function POST(request: Request) {
  return proxyPublicBackend("/contact-requests", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: await request.text(),
  });
}
