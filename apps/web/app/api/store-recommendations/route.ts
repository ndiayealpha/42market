import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

/** Public — "Recommander une épicerie" needs no account; apps/api saves the recommendation and emails the team. */
export async function POST(request: Request) {
  return proxyPublicBackend("/store-recommendations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: await request.text(),
  });
}
