/**
 * The customer's IP, for apps/api's per-IP rate limits: every backend call
 * leaves from this server, so without it all customers would share one
 * budget (5 logins a minute for the whole site…). In production Caddy sets
 * `X-Forwarded-For` to the real client address — it discards whatever the
 * browser sent — and apps/api only believes it from a peer on the private
 * network (its `TRUST_PROXY`). No `next/headers` here: proxy.ts passes its
 * own request's header.
 */
export function clientIpHeaderFrom(forwardedFor: string | null | undefined): Record<string, string> {
  const ip = forwardedFor?.split(",").at(-1)?.trim();
  return ip ? { "X-Forwarded-For": ip } : {};
}
