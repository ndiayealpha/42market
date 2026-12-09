import { describe, expect, it } from "vitest";

import { clientIpHeaderFrom } from "./client-ip-header";

describe("clientIpHeaderFrom", () => {
  it("forwards the address Caddy appended last", () => {
    expect(clientIpHeaderFrom("203.0.113.7")).toEqual({ "X-Forwarded-For": "203.0.113.7" });
    expect(clientIpHeaderFrom("10.0.0.1, 203.0.113.7")).toEqual({ "X-Forwarded-For": "203.0.113.7" });
  });

  it("forwards nothing without a client address", () => {
    expect(clientIpHeaderFrom(null)).toEqual({});
    expect(clientIpHeaderFrom(" ")).toEqual({});
  });
});
