import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { authProvider } from "@/src/features/auth/api/auth-provider";
import { createGoogleOAuthState, GOOGLE_OAUTH_COOKIE, googleOAuthCookieOptions } from "@/src/features/auth/api/google-oauth-state";
import { getSecret } from "@/src/features/auth/api/session";
import { resolveCallbackUrl, routes } from "@/src/lib/routing/routes";

/**
 * "Continuer avec Google": remembers state/nonce/PKCE in a signed cookie and
 * sends the browser to Google. `?callbackUrl=` (same-site path) is where the
 * person lands once signed in.
 */
export async function GET(request: NextRequest) {
  const callbackUrl = resolveCallbackUrl(request.nextUrl.searchParams.get("callbackUrl"));
  const { cookieValue, authorize } = createGoogleOAuthState(callbackUrl, getSecret());

  const url = await authProvider.googleAuthorizationUrl(authorize);
  if (!url) redirect(`${routes.auth.login}?erreur=GOOGLE_UNAVAILABLE`);

  (await cookies()).set(GOOGLE_OAUTH_COOKIE, cookieValue, googleOAuthCookieOptions());
  redirect(url);
}
