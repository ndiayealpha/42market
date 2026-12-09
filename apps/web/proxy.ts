import { NextResponse, type NextRequest } from "next/server";

import {
  buildLoginUrl,
  isProtectedRoute,
  isPublicRoute,
  resolveCallbackUrl,
} from "@/src/lib/routing/routes";
import { getSession } from "@/src/features/auth/server";
import {
  ACCESS_TOKEN_COOKIE,
  cookieOptions,
  isAccessTokenUsable,
  mintTokens,
  PAGE_REFRESH_MARGIN_SECONDS,
  REFRESH_TOKEN_COOKIE,
  refreshTokenCookieOptions,
  type MintedTokens,
} from "@/src/lib/backend/backend-tokens";
import { clientIpHeaderFrom } from "@/src/lib/backend/client-ip-header";

/**
 * Renews the backend access token (`42m_at`, ~15 min) before a page
 * renders when it's missing or about to lapse. A Server Component calling
 * the API (order page, checkout, merchant layout…) can't set cookies, so
 * it must find a fresh token already there: the new values go both on the
 * request (what this render reads) and on the response (what the browser
 * keeps). `null` when nothing needed renewing or the refresh failed.
 */
async function renewBackendTokens(request: NextRequest): Promise<MintedTokens | null> {
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
  if (!refreshToken) return null;
  if (isAccessTokenUsable(request.cookies.get(ACCESS_TOKEN_COOKIE)?.value, PAGE_REFRESH_MARGIN_SECONDS)) return null;

  const minted = await mintTokens(refreshToken, clientIpHeaderFrom(request.headers.get("x-forwarded-for")));
  if (!minted) return null;
  request.cookies.set(REFRESH_TOKEN_COOKIE, minted.refreshToken);
  request.cookies.set(ACCESS_TOKEN_COOKIE, minted.accessToken);
  return minted;
}

function withTokens(response: NextResponse, tokens: MintedTokens | null): NextResponse {
  if (tokens) {
    response.cookies.set(REFRESH_TOKEN_COOKIE, tokens.refreshToken, refreshTokenCookieOptions());
    response.cookies.set(ACCESS_TOKEN_COOKIE, tokens.accessToken, cookieOptions(tokens.expiresIn));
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

  if (isProtectedRoute(pathname) && !user) {
    const callbackUrl = `${pathname}${search}`;
    return NextResponse.redirect(new URL(buildLoginUrl(callbackUrl), request.url));
  }

  if (isPublicRoute(pathname) && pathname !== "/" && user) {
    return NextResponse.redirect(new URL(resolveCallbackUrl(null), request.url));
  }

  const tokens = user ? await renewBackendTokens(request) : null;
  return withTokens(NextResponse.next({ request: { headers: request.headers } }), tokens);
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|.*\\.(?:png|jpg|jpeg|svg|ico)$).*)",
  ],
};
