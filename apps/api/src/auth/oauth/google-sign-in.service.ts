import { randomBytes } from "node:crypto";
import { Injectable, Logger } from "@nestjs/common";
import type { AuthUserDto } from "@42markets/contracts";
import { createId } from "@paralleldrive/cuid2";

import { AppError } from "../../common/app-error.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AuthService, toAuthUserDto } from "../auth.service.js";
import { PasswordService } from "../password.service.js";
import type { GoogleIdentityClaims } from "./google-id-token.js";

export interface SignInResult {
  user: AuthUserDto;
  refreshToken: string;
  isNewUser: boolean;
}

/**
 * Turns verified Google claims into a 42 Markets session:
 * 1. a Google account already linked → that user;
 * 2. otherwise, only with an e-mail Google certifies as verified:
 *    an existing account with that e-mail gets linked (automatic linking),
 *    or a new account is created — no password, e-mail already verified.
 */
@Injectable()
export class GoogleSignInService {
  private readonly logger = new Logger(GoogleSignInService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly passwords: PasswordService
  ) {}

  private get db() {
    return this.prisma.client;
  }

  async signIn(claims: GoogleIdentityClaims, userAgent?: string): Promise<SignInResult> {
    const linked = await this.db.userIdentity.findUnique({
      where: { provider_subject: { provider: "GOOGLE", subject: claims.sub } },
      include: { user: true },
    });
    if (linked) {
      assertUsable(linked.user);
      await this.db.userIdentity.update({ where: { id: linked.id }, data: { email: claims.email, lastLoginAt: new Date() } });
      return this.open(linked.user, false, userAgent);
    }

    // Linking or creating on an e-mail Google hasn't verified would let anyone
    // claim someone else's address.
    if (!claims.emailVerified) {
      throw AppError.forbidden(
        "GOOGLE_EMAIL_NOT_VERIFIED",
        "Votre adresse Google n'est pas vérifiée. Vérifiez-la chez Google, ou créez un compte avec votre e-mail."
      );
    }

    const existing = await this.db.user.findUnique({ where: { email: claims.email } });
    if (existing) return this.linkExisting(existing, claims, userAgent);
    return this.create(claims, userAgent);
  }

  private async linkExisting(user: UserRow, claims: GoogleIdentityClaims, userAgent?: string): Promise<SignInResult> {
    assertUsable(user);
    const otherGoogle = await this.db.userIdentity.findUnique({ where: { userId_provider: { userId: user.id, provider: "GOOGLE" } } });
    if (otherGoogle) {
      throw AppError.conflict("GOOGLE_ACCOUNT_MISMATCH", "Ce compte 42 Markets est déjà lié à un autre compte Google.");
    }

    const now = new Date();
    // Never verified: whoever registered it never proved they own the address,
    // while Google just proved this person does. The password set at signup
    // (possibly by someone else) is dropped and its sessions closed, so an
    // account pre-registered with another person's e-mail can't be hijacked.
    const takeOver = !user.emailVerified;
    const unusableHash = takeOver ? await this.passwords.hash(randomBytes(32).toString("base64url")) : null;

    const updated = await this.db.$transaction(async (tx) => {
      await tx.userIdentity.create({ data: { id: createId(), userId: user.id, provider: "GOOGLE", subject: claims.sub, email: claims.email } });
      if (!takeOver || !unusableHash) return user;
      await tx.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: now, revokedReason: "PASSWORD_RESET" } });
      await tx.emailVerificationToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: now } });
      return tx.user.update({
        where: { id: user.id },
        data: { emailVerified: true, emailVerifiedAt: now, passwordHash: unusableHash, hasPassword: false },
      });
    });

    this.logger.log(`Google sign-in linked to existing user ${user.id}${takeOver ? " (unverified account taken over)" : ""}`);
    return this.open(updated, false, userAgent);
  }

  private async create(claims: GoogleIdentityClaims, userAgent?: string): Promise<SignInResult> {
    const now = new Date();
    const unusableHash = await this.passwords.hash(randomBytes(32).toString("base64url"));
    const fallbackFirstName = claims.email.split("@")[0] ?? "";

    try {
      const user = await this.db.user.create({
        data: {
          id: createId(),
          email: claims.email,
          passwordHash: unusableHash,
          hasPassword: false,
          firstName: (claims.givenName || fallbackFirstName).slice(0, 50),
          lastName: claims.familyName.slice(0, 50),
          emailVerified: true,
          emailVerifiedAt: now,
          identities: { create: { id: createId(), provider: "GOOGLE", subject: claims.sub, email: claims.email } },
        },
      });
      this.logger.log(`Account ${user.id} created with Google sign-in`);
      return this.open(user, true, userAgent);
    } catch (error) {
      // Two sign-ins racing for the same new e-mail / Google account.
      if ((error as { code?: string }).code === "P2002") {
        throw AppError.conflict("GOOGLE_SIGN_IN_RACE", "Connexion Google déjà en cours. Réessayez.");
      }
      throw error;
    }
  }

  private async open(user: UserRow, isNewUser: boolean, userAgent?: string): Promise<SignInResult> {
    const refreshToken = await this.auth.issueSession(user.id, userAgent);
    return { user: toAuthUserDto(user), refreshToken, isNewUser };
  }
}

interface UserRow {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: "CUSTOMER" | "MERCHANT" | "ADMIN";
  emailVerified: boolean;
  isActive: boolean;
  deletedAt: Date | null;
}

function assertUsable(user: UserRow): void {
  if (user.deletedAt || !user.isActive) throw AppError.forbidden("ACCOUNT_DISABLED", "Ce compte a été désactivé.");
}
