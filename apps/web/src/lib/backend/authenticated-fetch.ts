import { NextResponse } from "next/server";

import {
  clearAccessTokenCookie,
  clearRefreshTokenCookie,
  getAccessTokenCookie,
  getRefreshTokenCookie,
  setAccessTokenCookie,
  setRefreshTokenCookie,
} from "@/src/features/auth/api/backend-session";
import { deleteSession, getSession } from "@/src/features/auth/api/session";
import { CALL_SAFETY_MARGIN_SECONDS, isAccessTokenUsable, mintTokens } from "@/src/lib/backend/backend-tokens";
import { SESSION_EXPIRED_HEADER } from "@/src/lib/backend/session-expired";
import { clientIpHeaders } from "@/src/lib/backend/client-ip";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";

/** The backend session is over: sign the browser out entirely, so the page stops showing an account it can no longer act for. */
async function signOut(): Promise<"rejected"> {
  await Promise.all([clearAccessTokenCookie(), clearRefreshTokenCookie(), deleteSession()]).catch(() => {});
  return "rejected";
}

async function mintAccessToken(): Promise<string | "rejected" | null> {
  const refreshToken = await getRefreshTokenCookie();
  // An account cookie with no refresh token behind it is a session that's already gone.
  if (!refreshToken) return (await getSession()) ? signOut() : null;

  const minted = await mintTokens(refreshToken, await clientIpHeaders());
  if (minted === "rejected") return signOut();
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
 * 401) — never throws for that expected case. A session the API refused
 * comes back as a 401 marked with `SESSION_EXPIRED_HEADER` (cookies
 * already cleared), so the browser asks for a new sign-in.
 */
export async function callBackend(path: string, init?: RequestInit): Promise<Response | null> {
  let accessToken: string | "rejected" | null = await getAccessTokenCookie();
  if (!isAccessTokenUsable(accessToken, CALL_SAFETY_MARGIN_SECONDS)) {
    accessToken = await mintAccessToken();
  }
  if (accessToken === "rejected") return sessionExpiredResponse();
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
  const expired = response.headers.get(SESSION_EXPIRED_HEADER);
  return NextResponse.json(json, { status: response.status, headers: expired ? { [SESSION_EXPIRED_HEADER]: expired } : undefined });
}

function sessionExpiredResponse(): Response {
  return Response.json(
    { success: false, message: "Votre session a expiré : reconnectez-vous.", code: "SESSION_EXPIRED" },
    { status: 401, headers: { [SESSION_EXPIRED_HEADER]: "1" } }
  );
}
