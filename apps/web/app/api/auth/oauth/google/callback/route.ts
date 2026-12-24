import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { authProvider } from "@/src/features/auth/api/auth-provider";
import { GOOGLE_OAUTH_COOKIE, GOOGLE_OAUTH_COOKIE_PATH, readGoogleOAuthState } from "@/src/features/auth/api/google-oauth-state";
import { createSession, getSecret } from "@/src/features/auth/api/session";
import { resolveCallbackUrl, routes } from "@/src/lib/routing/routes";

const loginWithError = (code: string) => `${routes.auth.login}?erreur=${encodeURIComponent(code)}`;

/**
 * Google sends the browser back here. The signed cookie must match the
 * returned state (CSRF), then the API exchanges the code and signs the
 * person in; the web session cookies are set like a password login.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const store = await cookies();
  const cookieValue = store.get(GOOGLE_OAUTH_COOKIE)?.value;
  // Single use, whatever happens next.
  store.delete({ name: GOOGLE_OAUTH_COOKIE, path: GOOGLE_OAUTH_COOKIE_PATH });

  const googleError = params.get("error");
  if (googleError) redirect(loginWithError(googleError === "access_denied" ? "GOOGLE_CANCELLED" : "GOOGLE_FAILED"));

  const pending = readGoogleOAuthState(cookieValue, params.get("state"), getSecret());
  const code = params.get("code");
  if (!pending || !code) redirect(loginWithError("GOOGLE_STATE_INVALID"));

  const result = await authProvider.authenticateWithGoogle({ code, codeVerifier: pending.codeVerifier, nonce: pending.nonce });
  if ("error" in result) redirect(loginWithError(result.error));

  await createSession(result.user);
  // Validated when the flow started (signed cookie) — checked again here as defence in depth.
  redirect(resolveCallbackUrl(pending.callbackUrl));
}
