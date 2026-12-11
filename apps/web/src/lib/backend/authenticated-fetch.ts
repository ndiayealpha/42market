import { NextResponse } from "next/server";

import {
  clearAccessTokenCookie,
  getAccessTokenCookie,
  getRefreshTokenCookie,
  setAccessTokenCookie,
  setRefreshTokenCookie,
} from "@/src/features/auth/api/backend-session";
import { CALL_SAFETY_MARGIN_SECONDS, isAccessTokenUsable, mintTokens } from "@/src/lib/backend/backend-tokens";
import { clientIpHeaders } from "@/src/lib/backend/client-ip";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";

async function mintAccessToken(): Promise<string | null> {
  const refreshToken = await getRefreshTokenCookie();
  if (!refreshToken) return null;

  const minted = await mintTokens(refreshToken, await clientIpHeaders());
  if (!minted) {
    await clearAccessTokenCookie().catch(() => {});
    return null;
  }

  // Every caller re-applies both cookies to its OWN response, even one
  // that only awaited another request's in-flight mint (backend-tokens.ts).
  try {
    await setRefreshTokenCookie(minted.refreshToken);
    await setAccessTokenCookie(minted.accessToken, minted.expiresIn);
  } catch {
    // A Server Component can't set cookies. proxy.ts renews the tokens
    // before every page render so this shouldn't happen; if it does, this
    // render still uses the new access token instead of crashing.
    console.warn("[auth] tokens refreshed during a page render — proxy.ts should have renewed them first");
  }
  return minted.accessToken;
}

/**
 * Server-only — calls the given backend path as the current session's
 * user. Reuses the cached `42m_at` access token (apps/api's JWT, ~15 min)
 * across calls instead of minting a new one every time: `/auth/refresh`
 * *rotates* the refresh token, so several of this app's own concurrent
 * requests (e.g. a page loading cart + favorites + notification counts at
 * once) would otherwise race to refresh with the same now-stale `42m_rt`
 * value and all but the first would get rejected — reproduced live. Only
 * refreshes when the cached token is missing or actually close to expiry.
 *
 * Returns `null` when there is no session at all (caller should respond
 * 401) — never throws for that expected case.
 */
export async function callBackend(path: string, init?: RequestInit): Promise<Response | null> {
  let accessToken = await getAccessTokenCookie();
  if (!isAccessTokenUsable(accessToken, CALL_SAFETY_MARGIN_SECONDS)) {
    accessToken = await mintAccessToken();
  }
  if (!accessToken) return null;

  return fetch(`${BACKEND_URL}${path}`, {
    ...init,
    headers: { ...init?.headers, ...(await clientIpHeaders()), Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
}

/**
 * The common shape of every `app/api/*` route in this file's callers: proxy
 * one backend call verbatim (same status, same JSON body) or 401 when there
 * is no session. Keeps each route handler to a one-liner.
 */
export async function proxyBackend(path: string, init?: RequestInit): Promise<NextResponse> {
  const response = await callBackend(path, init);
  if (!response) {
    return NextResponse.json({ success: false, message: "Authentification requise.", code: "UNAUTHENTICATED" }, { status: 401 });
  }
  const json: unknown = await response.json().catch(() => ({ success: false, message: "Réponse invalide.", code: "INVALID_RESPONSE" }));
  return NextResponse.json(json, { status: response.status });
}
