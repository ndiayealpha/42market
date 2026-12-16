/**
 * The backend session's two cookies and the refresh call, shared by
 * `proxy.ts` (which renews them before a page renders — the only place a
 * page request may still set cookies) and `authenticated-fetch.ts` (route
 * handlers). No `next/headers` here: callers read and write cookies their
 * own way.
 */

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";

export const ACCESS_TOKEN_COOKIE = "42m_at";
export const REFRESH_TOKEN_COOKIE = "42m_rt";
const REFRESH_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days — matches apps/api's REFRESH_TOKEN_TTL_DAYS default

/**
 * A route handler treats the cached access token as expired this many
 * seconds before its real `exp`, so it's never sent right as it lapses.
 */
export const CALL_SAFETY_MARGIN_SECONDS = 15;
/**
 * `proxy.ts` renews earlier than that, so a page that starts rendering
 * always holds a token that outlives its render — a Server Component can't
 * set cookies, so it must never be the one that has to refresh.
 */
export const PAGE_REFRESH_MARGIN_SECONDS = 120;

export function cookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export const refreshTokenCookieOptions = () => cookieOptions(REFRESH_TOKEN_TTL_SECONDS);

/** Decodes (never verifies — the backend already does that on every real call) a JWT's `exp` claim, in epoch seconds. `null` for anything unparseable. */
export function decodeJwtExp(token: string): number | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const json = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: number };
    return typeof json.exp === "number" ? json.exp : null;
  } catch {
    return null;
  }
}

export function isAccessTokenUsable(token: string | null | undefined, marginSeconds: number, nowMs = Date.now()): token is string {
  if (!token) return false;
  const exp = decodeJwtExp(token);
  if (exp === null) return false;
  return nowMs / 1000 < exp - marginSeconds;
}

export interface MintedTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

// Several requests can need a refresh at once (a page's own `app/api/*`
// calls, or the proxy and those calls). `/auth/refresh` *rotates* the
// refresh token, so every request presenting the same not-yet-rotated value
// shares the one real network call instead of racing — reproduced live.
// The promise resolves with raw token values only: each caller writes the
// cookies to its OWN response (cookies are request-scoped).
const inFlightMints = new Map<string, Promise<MintResult>>();

/**
 * `"rejected"`: the API refused the refresh token (revoked, expired, account
 * disabled) — the session is over and the caller signs the browser out.
 * `null`: no answer (backend down…) — keep everything, try again later.
 */
export type MintResult = MintedTokens | "rejected" | null;


/** `clientIp`: the customer's forwarded-IP header (client-ip-header.ts), for the refresh endpoint's rate limit. */
export async function mintTokens(refreshToken: string, clientIp: Record<string, string> = {}): Promise<MintResult> {
  const existing = inFlightMints.get(refreshToken);
  if (existing) return existing;

  const mint = (async (): Promise<MintResult> => {
    try {
      const refreshed = await fetch(`${BACKEND_URL}/api/v1/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...clientIp },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
      });
      if (refreshed.status === 401) return "rejected";
      if (!refreshed.ok) return null;

      const json: { data?: { accessToken?: string; refreshToken?: string; expiresIn?: number } } = await refreshed.json();
      const accessToken = json.data?.accessToken;
      const nextRefreshToken = json.data?.refreshToken;
      const expiresIn = json.data?.expiresIn;
      if (!accessToken || !nextRefreshToken || !expiresIn) return null;

      return { accessToken, refreshToken: nextRefreshToken, expiresIn };
    } catch {
      // Backend unreachable: no new tokens this time; the caller keeps what it has.
      return null;
    }
  })();

  inFlightMints.set(refreshToken, mint);
  try {
    return await mint;
  } finally {
    inFlightMints.delete(refreshToken);
  }
}
