import { cookies } from "next/headers";

import { ACCESS_TOKEN_COOKIE, cookieOptions, REFRESH_TOKEN_COOKIE, refreshTokenCookieOptions } from "@/src/lib/backend/backend-tokens";

/**
 * The backend's own opaque refresh token — stored in a *second*, separate
 * httpOnly cookie from `42m_session` (see session.ts), which keeps its
 * existing shape untouched. Holds only the token, never any user data: the
 * browser never sees it either way, but keeping the two concerns apart means
 * a backend session revocation (logout-all, password reset) can't desync
 * from the UI's own `SessionUser` cookie by accident.
 */
// Cookie name ("42m_rt") and options live in src/lib/backend/backend-tokens.ts, shared with proxy.ts.

export async function setRefreshTokenCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(REFRESH_TOKEN_COOKIE, token, refreshTokenCookieOptions());
}

export async function getRefreshTokenCookie(): Promise<string | null> {
  const store = await cookies();
  return store.get(REFRESH_TOKEN_COOKIE)?.value ?? null;
}

export async function clearRefreshTokenCookie(): Promise<void> {
  const store = await cookies();
  store.delete(REFRESH_TOKEN_COOKIE);
}

/**
 * Caches the backend's short-lived JWT access token (`apps/api`'s
 * `JWT_ACCESS_TOKEN_TTL`, 15 min by default) between calls — without this,
 * every single protected proxy call (`authenticated-fetch.ts`'s
 * `callBackend`) would hit `/auth/refresh`, which *rotates* the refresh
 * token. Several of this app's own concurrent requests (e.g. a page
 * loading cart + favorites + notification counts at once) would then race
 * to refresh with the same now-stale `42m_rt` value, and all but the
 * first would get rejected — reproduced live, not a hypothetical.
 */
// Cookie name: "42m_at" (backend-tokens.ts).

export async function setAccessTokenCookie(token: string, expiresInSeconds: number): Promise<void> {
  const store = await cookies();
  store.set(ACCESS_TOKEN_COOKIE, token, cookieOptions(expiresInSeconds));
}

export async function getAccessTokenCookie(): Promise<string | null> {
  const store = await cookies();
  return store.get(ACCESS_TOKEN_COOKIE)?.value ?? null;
}

export async function clearAccessTokenCookie(): Promise<void> {
  const store = await cookies();
  store.delete(ACCESS_TOKEN_COOKIE);
}
