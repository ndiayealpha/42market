import { NextResponse, type NextRequest } from "next/server";

import {
  buildLoginUrl,
  isProtectedRoute,
  isPublicRoute,
  resolveCallbackUrl,
  routes,
} from "@/src/lib/routing/routes";
import { getSession } from "@/src/features/auth/server";
import { buildSessionCookie, SESSION_COOKIE } from "@/src/features/auth/api/session";
import {
  ACCESS_TOKEN_COOKIE,
  cookieOptions,
  isAccessTokenUsable,
  mintTokens,
  type MintResult,
  PAGE_REFRESH_MARGIN_SECONDS,
  REFRESH_TOKEN_COOKIE,
  refreshTokenCookieOptions,
} from "@/src/lib/backend/backend-tokens";
import type { SessionUser } from "@/src/features/auth/types/session.types";
import { clientIpHeaderFrom } from "@/src/lib/backend/client-ip-header";
import { isReachableWhileRestricted, isSiteRestricted } from "@/src/features/site-access/site-access.server";

/**
 * Renews the backend access token (`42m_at`, ~15 min) before a page
 * renders when it's missing or about to lapse. A Server Component calling
 * the API (order page, checkout, merchant layout…) can't set cookies, so
 * it must find a fresh token already there: the new values go both on the
 * request (what this render reads) and on the response (what the browser
 * keeps). `null` when nothing needed renewing or the backend didn't answer;
 * `"rejected"` when the API refused the session (the browser is then signed out).
 */
async function renewBackendTokens(request: NextRequest): Promise<MintResult> {
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
  // Only called for a signed-in account cookie: without its refresh token it can't act for anyone.
  if (!refreshToken) {
    request.cookies.delete(SESSION_COOKIE);
    return "rejected";
  }
  if (isAccessTokenUsable(request.cookies.get(ACCESS_TOKEN_COOKIE)?.value, PAGE_REFRESH_MARGIN_SECONDS)) return null;

  const minted = await mintTokens(refreshToken, clientIpHeaderFrom(request.headers.get("x-forwarded-for")));
  if (minted === "rejected") {
    // This render must not see the dead session either.
    for (const name of [ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE, SESSION_COOKIE]) request.cookies.delete(name);
    return "rejected";
  }
  if (!minted) return null;
  request.cookies.set(REFRESH_TOKEN_COOKIE, minted.refreshToken);
  request.cookies.set(ACCESS_TOKEN_COOKIE, minted.accessToken);
  return minted;
}

/**
 * Applies a renewal to the response: new tokens — plus the account cookie
 * pushed 30 more days ahead (sliding: an active customer never gets signed
 * out) — or, for a refused session, all three cookies cleared.
 */
function withTokens(response: NextResponse, tokens: MintResult, user: SessionUser | null): NextResponse {
  if (tokens === "rejected") {
    for (const name of [ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE, SESSION_COOKIE]) response.cookies.delete(name);
  } else if (tokens) {
    response.cookies.set(REFRESH_TOKEN_COOKIE, tokens.refreshToken, refreshTokenCookieOptions());
    response.cookies.set(ACCESS_TOKEN_COOKIE, tokens.accessToken, cookieOptions(tokens.expiresIn));
    if (user) {
      const session = buildSessionCookie(user);
      response.cookies.set(session.name, session.value, session.options);
    }
  }
  return response;
}

/**
 * Optimistic, cookie-only auth check that runs before every route.
 * This is the first line of defense (fast, no DB access); each
 * protected page still calls `verifySession` from the DAL, which is
 * the check that actually protects the data (see docs/guides/authentication).
 */
export default async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const user = await getSession();
  const isApiRoute = pathname.startsWith("/api/");

  // "Accès restreint" (admin settings): only a signed-in admin whose backend
  // session is still alive gets through — a withdrawn admin's sessions are
  // revoked, so the refresh fails and the stale cookie role isn't enough.
  // apps/api still checks the role itself on every admin call.
  let renewed: MintResult = null;
  if (!isReachableWhileRestricted(pathname) && (await isSiteRestricted())) {
    renewed = user?.role === "admin" ? await renewBackendTokens(request) : null;
    const adminAlive = user?.role === "admin" && isAccessTokenUsable(request.cookies.get(ACCESS_TOKEN_COOKIE)?.value, 0);
    if (!adminAlive) {
      if (isApiRoute) {
        return withTokens(
          NextResponse.json({ success: false, code: "SITE_RESTRICTED", message: "Le site est momentanément en accès restreint." }, { status: 403 }),
          renewed,
          null
        );
      }
      const gate = new URL(routes.restrictedAccess, request.url);
      if (pathname !== "/") gate.searchParams.set("callbackUrl", `${pathname}${search}`);
      return withTokens(NextResponse.redirect(gate), renewed, null);
    }
  }

  // The app/api/* route handlers manage their own tokens (only the restricted-access check above may have renewed them).
  if (isApiRoute) return withTokens(NextResponse.next({ request: { headers: request.headers } }), renewed, user);

  // Pages: renew first, so a session the API refused counts as signed out
  // below — a protected page then asks for a new sign-in and comes back.
  const tokens = renewed ?? (user ? await renewBackendTokens(request) : null);
  const signedIn = tokens === "rejected" ? null : user;

  if (isProtectedRoute(pathname) && !signedIn) {
    const callbackUrl = `${pathname}${search}`;
    return withTokens(NextResponse.redirect(new URL(buildLoginUrl(callbackUrl), request.url)), tokens, null);
  }

  // An e-mailed link (reset password, verify e-mail) must work even while signed in — only the login/sign-up screens send a signed-in user home.
  const isEmailLinkPage = pathname === routes.auth.resetPassword || pathname === routes.auth.verifyEmail;
  if (isPublicRoute(pathname) && pathname !== "/" && !isEmailLinkPage && signedIn) {
    // Back to where they were headed (validated same-site path), home otherwise.
    const destination = resolveCallbackUrl(request.nextUrl.searchParams.get("callbackUrl"));
    return withTokens(NextResponse.redirect(new URL(destination, request.url)), tokens, signedIn);
  }

  return withTokens(NextResponse.next({ request: { headers: request.headers } }), tokens, signedIn);
}

export const config = {
  matcher: [
    // `api` included: while "Accès restreint" is on, the app's own API routes are closed too.
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|.*\\.(?:png|jpg|jpeg|svg|ico)$).*)",
  ],
};
