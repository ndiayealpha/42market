import { createHash, randomBytes } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";

export interface AccessTokenPayload {
  sub: string;
  role: "CUSTOMER" | "MERCHANT" | "ADMIN";
  emailVerified: boolean;
}

const SECONDS_PER_UNIT: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };

function ttlToSeconds(ttl: string): number {
  const match = /^(\d+)([smhd])$/.exec(ttl);
  if (!match) return 900;
  return Number(match[1]) * (SECONDS_PER_UNIT[match[2]] ?? 60);
}

/**
 * Two unrelated token kinds, both handled here:
 * - opaque random tokens (email verification, password reset, refresh
 *   sessions) — only their SHA-256 hash is ever persisted, see each
 *   model's comment in schema.prisma.
 * - short-lived signed JWT access tokens (`Authorization: Bearer`).
 */
@Injectable()
export class TokenService {
  constructor(private readonly jwt: JwtService) {}

  generateOpaqueToken(): { token: string; hash: string } {
    const token = randomBytes(32).toString("base64url");
    return { token, hash: this.hashToken(token) };
  }

  hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  signAccessToken(payload: AccessTokenPayload): { token: string; expiresIn: number } {
    const expiresIn = ttlToSeconds(process.env.JWT_ACCESS_TOKEN_TTL ?? "15m");
    return { token: this.jwt.sign(payload, { expiresIn }), expiresIn };
  }

  verifyAccessToken(token: string): AccessTokenPayload {
    return this.jwt.verify<AccessTokenPayload>(token);
  }
}
