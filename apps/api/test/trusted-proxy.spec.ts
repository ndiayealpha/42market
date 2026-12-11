import type { ExecutionContext } from "@nestjs/common";

import { isUnattributedProxyRead } from "../src/common/trusted-proxy.js";

/** A request as Express would see it from `peer`, with the client IPs it resolved from X-Forwarded-For. */
function contextOf(method: string, peer: string, ips: string[] = []): ExecutionContext {
  // What Express's "trust proxy fn" does for "uniquelocal": private addresses only.
  const app = { get: (key: string) => (key === "trust proxy fn" ? (address: string) => /^(10|172\.(1[6-9]|2\d|3[01])|192\.168)\./.test(address) : undefined) };
  const request = { method, ips, app, socket: { remoteAddress: peer } };
  return { switchToHttp: () => ({ getRequest: () => request }) } as unknown as ExecutionContext;
}

describe("isUnattributedProxyRead", () => {
  const previous = process.env.TRUST_PROXY;
  afterEach(() => {
    if (previous === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = previous;
  });

  it("never skips rate limiting when no proxy is trusted (dev, tests)", () => {
    delete process.env.TRUST_PROXY;
    expect(isUnattributedProxyRead(contextOf("GET", "172.18.0.5"))).toBe(false);
  });

  it("skips only the web server's own reads, never writes nor attributed or outside requests", () => {
    process.env.TRUST_PROXY = "uniquelocal";
    expect(isUnattributedProxyRead(contextOf("GET", "172.18.0.5"))).toBe(true);
    expect(isUnattributedProxyRead(contextOf("POST", "172.18.0.5"))).toBe(false);
    expect(isUnattributedProxyRead(contextOf("GET", "172.18.0.5", ["203.0.113.7"]))).toBe(false);
    expect(isUnattributedProxyRead(contextOf("GET", "203.0.113.7"))).toBe(false);
  });
});
