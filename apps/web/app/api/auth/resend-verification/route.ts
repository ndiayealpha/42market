import { resendVerificationRequestSchema } from "@42markets/contracts";
import { NextResponse } from "next/server";

import { proxyPublicBackend } from "@/src/lib/backend/public-proxy";

/**
 * "Renvoyer l'e-mail d'activation" — proxied to apps/api, which answers the
 * same way whether the account exists or not (no e-mail enumeration) and
 * rate-limits per client IP (forwarded by `proxyPublicBackend`).
 */
export async function POST(request: Request) {
  const parsed = resendVerificationRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, code: "VALIDATION_ERROR", message: "Adresse e-mail invalide." }, { status: 400 });
  }
  return proxyPublicBackend("/auth/resend-verification", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(parsed.data),
  });
}
