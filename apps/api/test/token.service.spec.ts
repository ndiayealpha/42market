import { JwtService } from "@nestjs/jwt";

import { TokenService } from "../src/auth/token.service.js";

describe("TokenService", () => {
  const service = new TokenService(new JwtService({ secret: "test-secret" }));

  it("generates a unique opaque token each time, with a deterministic hash", () => {
    const first = service.generateOpaqueToken();
    const second = service.generateOpaqueToken();

    expect(first.token).not.toBe(second.token);
    expect(first.hash).not.toBe(second.hash);
    expect(service.hashToken(first.token)).toBe(first.hash);
  });

  it("signs and verifies an access token round-trip", () => {
    const { token, expiresIn } = service.signAccessToken({ sub: "user-1", role: "CUSTOMER", emailVerified: true });

    expect(expiresIn).toBeGreaterThan(0);
    const payload = service.verifyAccessToken(token);
    expect(payload).toMatchObject({ sub: "user-1", role: "CUSTOMER", emailVerified: true });
  });

  it("rejects a tampered access token", () => {
    const { token } = service.signAccessToken({ sub: "user-1", role: "CUSTOMER", emailVerified: true });
    expect(() => service.verifyAccessToken(`${token}tampered`)).toThrow();
  });
});
