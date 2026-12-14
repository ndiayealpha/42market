import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import { request as httpsRequest } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";

import { IMAGE_UPLOAD_RULES } from "@42markets/contracts";

/**
 * Downloads an image from a URL given in an admin CSV import — server-side,
 * so guarded against SSRF: https only (port 443), no credentials in the URL,
 * and the host must resolve to public addresses only. The check runs inside
 * the socket's own DNS lookup (no second resolution an attacker could
 * rebind), and again on every redirect (3 at most). Size-capped while
 * streaming, time-limited.
 */

const BLOCKED = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const)
  BLOCKED.addSubnet(network, prefix, "ipv4");
for (const [network, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["64:ff9b::", 96],
  ["100::", 64],
  ["2001:db8::", 32],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const)
  BLOCKED.addSubnet(network, prefix, "ipv6");

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 0) return false;
  if (family === 6 && address.toLowerCase().startsWith("::ffff:")) {
    // IPv4-mapped: judge the IPv4 address it carries.
    const v4 = address.slice(7);
    return isIP(v4) === 4 && !BLOCKED.check(v4, "ipv4");
  }
  return !BLOCKED.check(address, family === 4 ? "ipv4" : "ipv6");
}

export class RemoteImageError extends Error {}

/** A DNS lookup that refuses any non-public answer — used by the socket itself. */
const guardedLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "", 0);
    const list = addresses as unknown as LookupAddress[];
    const unsafe = list.find((entry) => !isPublicAddress(entry.address));
    if (list.length === 0 || unsafe) return callback(new RemoteImageError("adresse non publique") as NodeJS.ErrnoException, "", 0);
    if ((options as { all?: boolean }).all) return (callback as unknown as (error: null, addresses: LookupAddress[]) => void)(null, list);
    return callback(null, list[0]!.address, list[0]!.family);
  });
};

function checkUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new RemoteImageError("adresse invalide");
  }
  if (url.protocol !== "https:") throw new RemoteImageError("seules les adresses https sont acceptées");
  if (url.username || url.password) throw new RemoteImageError("adresse avec identifiants refusée");
  if (url.port && url.port !== "443") throw new RemoteImageError("port non autorisé");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) && !isPublicAddress(host)) throw new RemoteImageError("adresse non publique");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) throw new RemoteImageError("adresse non publique");
  return url;
}

interface FetchOptions {
  maxBytes?: number;
  timeoutMs?: number;
  maxRedirects?: number;
}

/** The image's bytes (type still to be sniffed by the caller). Throws RemoteImageError with a French reason. */
export async function fetchRemoteImage(raw: string, options: FetchOptions = {}): Promise<Buffer> {
  const maxBytes = options.maxBytes ?? IMAGE_UPLOAD_RULES.maxBytes;
  const timeoutMs = options.timeoutMs ?? 10_000;
  let url = checkUrl(raw);
  for (let redirects = 0; ; redirects += 1) {
    const result = await getOnce(url, maxBytes, timeoutMs);
    if (result.kind === "body") return result.body;
    if (redirects >= (options.maxRedirects ?? 3)) throw new RemoteImageError("trop de redirections");
    url = checkUrl(new URL(result.location, url).toString());
  }
}

function getOnce(url: URL, maxBytes: number, timeoutMs: number): Promise<{ kind: "body"; body: Buffer } | { kind: "redirect"; location: string }> {
  return new Promise((resolve, reject) => {
    const req = httpsRequest(url, { method: "GET", lookup: guardedLookup, headers: { accept: "image/jpeg,image/png,image/webp", "user-agent": "42markets-catalog-import" } }, (res) => {
      const status = res.statusCode ?? 0;
      if (status >= 300 && status < 400 && res.headers.location) {
        res.resume();
        return resolve({ kind: "redirect", location: res.headers.location });
      }
      if (status !== 200) {
        res.resume();
        return reject(new RemoteImageError(`le serveur a répondu ${status}`));
      }
      const declared = Number(res.headers["content-length"] ?? 0);
      if (declared > maxBytes) {
        res.destroy();
        return reject(new RemoteImageError(`image trop lourde (${Math.round(maxBytes / 1024 / 1024)} Mo max.)`));
      }
      const chunks: Buffer[] = [];
      let size = 0;
      res.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > maxBytes) {
          res.destroy();
          reject(new RemoteImageError(`image trop lourde (${Math.round(maxBytes / 1024 / 1024)} Mo max.)`));
        } else chunks.push(chunk);
      });
      res.on("end", () => resolve({ kind: "body", body: Buffer.concat(chunks) }));
      res.on("error", (error) => reject(error instanceof RemoteImageError ? error : new RemoteImageError("téléchargement interrompu")));
    });
    req.setTimeout(timeoutMs, () => req.destroy(new RemoteImageError("délai dépassé")));
    req.on("error", (error) => reject(error instanceof RemoteImageError ? error : new RemoteImageError(error.message.includes("non publique") ? "adresse non publique" : "serveur injoignable")));
    req.end();
  });
}
