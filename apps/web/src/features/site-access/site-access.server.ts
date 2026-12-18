const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";
/** How long the proxy trusts its last answer: a switch in the admin settings reaches every visitor within this. */
const CACHE_MS = 5_000;
const TIMEOUT_MS = 2_000;

let cached: { restricted: boolean; expiresAt: number } | null = null;

/**
 * Whether the admin "Accès restreint" switch is on (apps/api
 * `GET /platform/access`). Read by the proxy on every request, so kept in
 * memory a few seconds. If the API can't be reached, the last known answer
 * stands (a restricted site doesn't open up because the API hiccupped);
 * before any answer at all, the site is treated as open.
 */
export async function isSiteRestricted(options: { fresh?: boolean } = {}): Promise<boolean> {
  const now = Date.now();
  if (!options.fresh && cached && cached.expiresAt > now) return cached.restricted;
  try {
    const response = await fetch(`${BACKEND_URL}/api/v1/platform/access`, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`status ${response.status}`);
    const body = (await response.json()) as { data?: { restricted?: unknown } };
    const restricted = body.data?.restricted === true;
    cached = { restricted, expiresAt: now + CACHE_MS };
    return restricted;
  } catch {
    const fallback = cached?.restricted ?? false;
    cached = { restricted: fallback, expiresAt: now + CACHE_MS };
    return fallback;
  }
}

/** Paths a visitor still reaches while the site is restricted: the gate itself, the password-reset pages (an admin who forgot theirs) and robots.txt (which then forbids indexing). */
export function isReachableWhileRestricted(pathname: string): boolean {
  if (pathname === "/robots.txt") return true;
  return ["/acces-restreint", "/auth/forgot-password", "/auth/reset-password"].some((path) => pathname === path || pathname.startsWith(`${path}/`));
}
