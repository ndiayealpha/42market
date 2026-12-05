const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";

/**
 * URL for a PUBLIC apps/api endpoint (no session needed), usable from both
 * sides: a Server Component calls the backend directly (a relative `fetch`
 * doesn't resolve on the server), the browser goes through this app's own
 * `app/api/*` proxy routes (`BACKEND_URL` isn't exposed to the client — see
 * `proxyPublicBackend` in public-proxy.ts). Both route trees mirror each
 * other: `/shops/x` ↔ `/api/v1/shops/x`.
 *
 * Client-safe on purpose (no `next/server` import): repositories using it
 * run in the browser too.
 */
export function publicApiUrl(path: string): string {
  return typeof window === "undefined" ? `${BACKEND_URL}/api/v1${path}` : `/api${path}`;
}
