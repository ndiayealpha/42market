import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

/** Public — the "Ouvrir ma boutique" form is filled in without an account. */
export async function POST(request: Request) {
  return proxyPublicBackend("/merchant-applications", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: await request.text(),
  });
}
