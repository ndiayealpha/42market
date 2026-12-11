import type { ExecutionContext } from "@nestjs/common";
import type { Request } from "express";

/**
 * In production the API sits behind the web app (Next.js calls it
 * server-to-server) and Caddy (the Stripe webhook): both on the private
 * Docker network. `TRUST_PROXY` (Express syntax, e.g. "uniquelocal") tells
 * Express to read the client's IP from `X-Forwarded-For` when — and only
 * when — the request comes from such a proxy, so rate limits apply per
 * customer, not to the whole web server at once. Unset (dev, tests): the
 * socket address, as before.
 */
export function trustProxySetting(): string | undefined {
  return process.env.TRUST_PROXY?.trim() || undefined;
}

/**
 * A read the web server makes on its own behalf (Server Component render of
 * public data, where the customer's IP isn't known): not rate-limited per IP,
 * since every customer would share the web server's single budget. Writes
 * (login, sign-up, orders…) are always limited.
 */
export function isUnattributedProxyRead(context: ExecutionContext): boolean {
  if (!trustProxySetting()) return false;
  const request = context.switchToHttp().getRequest<Request>();
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  if (request.ips.length > 0) return false; // the client's IP was forwarded: limit on it
  const trusts = request.app.get("trust proxy fn") as ((address: string, hop: number) => boolean) | undefined;
  const peer = request.socket.remoteAddress;
  return Boolean(trusts && peer && trusts(peer, 0));
}
