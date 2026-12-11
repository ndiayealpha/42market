import { describe, expect, it } from "vitest";

import { CALL_SAFETY_MARGIN_SECONDS, decodeJwtExp, isAccessTokenUsable, PAGE_REFRESH_MARGIN_SECONDS } from "./backend-tokens";

const jwtExpiringAt = (expSeconds: number) => `header.${Buffer.from(JSON.stringify({ sub: "u1", exp: expSeconds })).toString("base64url")}.signature`;

describe("backend tokens", () => {
  const now = Date.UTC(2026, 11, 5, 10, 0, 0);
  const inSeconds = (seconds: number) => jwtExpiringAt(now / 1000 + seconds);

  it("reads a JWT's exp, and nothing from a malformed token", () => {
    expect(decodeJwtExp(jwtExpiringAt(1_800_000_000))).toBe(1_800_000_000);
    expect(decodeJwtExp("not-a-jwt")).toBeNull();
    expect(decodeJwtExp("a.%%%.c")).toBeNull();
  });

  it("treats a missing or unreadable token as unusable", () => {
    expect(isAccessTokenUsable(null, 0, now)).toBe(false);
    expect(isAccessTokenUsable("garbage", 0, now)).toBe(false);
  });

  it("renews before a page renders well before a route handler would", () => {
    // 60 s left: still fine for a route handler's call, but the proxy renews it so a render never has to.
    const token = inSeconds(60);
    expect(isAccessTokenUsable(token, CALL_SAFETY_MARGIN_SECONDS, now)).toBe(true);
    expect(isAccessTokenUsable(token, PAGE_REFRESH_MARGIN_SECONDS, now)).toBe(false);
    expect(isAccessTokenUsable(inSeconds(10 * 60), PAGE_REFRESH_MARGIN_SECONDS, now)).toBe(true);
    expect(isAccessTokenUsable(inSeconds(-1), 0, now)).toBe(false);
  });
});
