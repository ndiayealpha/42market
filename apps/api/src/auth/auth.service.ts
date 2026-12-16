import { Injectable } from "@nestjs/common";
import type { AuthUserDto, ChangePasswordRequest, LoginRequest, RegisterRequest } from "@42markets/contracts";
import { createId } from "@paralleldrive/cuid2";

import { PrismaService } from "../prisma/prisma.service.js";
import { AppError } from "../common/app-error.js";
import { MailerService } from "./mailer.service.js";
import { PasswordService } from "./password.service.js";
import { TokenService } from "./token.service.js";

const EMAIL_VERIFICATION_TTL_MS = 60 * 60 * 1000; // 1h, matches the copy in mailer.templates.ts
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 1h, matches the copy in mailer.templates.ts
const REFRESH_TOKEN_TTL_MS = Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 30) * 24 * 60 * 60 * 1000;
const REFRESH_GRACE_PERIOD_MS = 10_000; // see the comment in refresh() below

// TEMPORARY, in the sense that it should go back to `true` once a real
// mailer (Mailpit/real SMTP) is reliably reachable in every environment this
// runs in — until then there's no way for a user to ever receive the
// verification link, so forcing it would make the login gate itself
// unusable. Set AUTH_REQUIRE_EMAIL_VERIFICATION=false to bypass it (new
// accounts are created already verified, no verification email is sent).
/** Shown when an account created with Google has no password yet ("mot de passe oublié" creates one). */
export const PASSWORD_NOT_SET_MESSAGE =
  "Ce compte a été créé avec Google et n'a pas encore de mot de passe. Continuez avec Google, ou créez un mot de passe via « Mot de passe oublié ».";

const REQUIRE_EMAIL_VERIFICATION = process.env.AUTH_REQUIRE_EMAIL_VERIFICATION !== "false";

interface UserRecord {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: "CUSTOMER" | "MERCHANT" | "ADMIN";
  emailVerified: boolean;
}

export function toAuthUserDto(user: UserRecord): AuthUserDto {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    emailVerified: user.emailVerified,
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly mailer: MailerService
  ) {}

  private get db() {
    return this.prisma.client;
  }

  async register(input: RegisterRequest): Promise<{ user: AuthUserDto }> {
    const existing = await this.db.user.findUnique({ where: { email: input.email } });
    if (existing) {
      throw AppError.conflict("EMAIL_TAKEN", "Cette adresse e-mail est déjà utilisée.", [
        { field: "email", message: "Cette adresse e-mail est déjà utilisée." },
      ]);
    }

    const passwordHash = await this.passwords.hash(input.password);
    const user = await this.db.user.create({
      data: {
        id: createId(),
        email: input.email,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        phoneCountryCode: input.phoneCountryCode,
        phoneNumber: input.phoneNumber,
        newsletterOptIn: input.newsletterOptIn ?? false,
        ...(REQUIRE_EMAIL_VERIFICATION ? {} : { emailVerified: true, emailVerifiedAt: new Date() }),
      },
    });

    if (REQUIRE_EMAIL_VERIFICATION) {
      await this.issueEmailVerification(user.id, user.email, user.firstName);
    }

    return { user: toAuthUserDto(user) };
  }

  private async issueEmailVerification(userId: string, email: string, firstName: string): Promise<void> {
    const { token, hash } = this.tokens.generateOpaqueToken();
    await this.db.emailVerificationToken.create({
      data: { id: createId(), userId, tokenHash: hash, expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS) },
    });
    await this.mailer.sendVerificationEmail(email, firstName, token);
  }

  async verifyEmail(token: string): Promise<void> {
    const record = await this.db.emailVerificationToken.findUnique({ where: { tokenHash: this.tokens.hashToken(token) } });

    if (!record) throw AppError.badRequest("TOKEN_INVALID", "Lien de vérification invalide.");
    if (record.usedAt) throw AppError.badRequest("TOKEN_ALREADY_USED", "Ce lien de vérification a déjà été utilisé.");
    if (record.expiresAt < new Date()) throw AppError.badRequest("TOKEN_EXPIRED", "Ce lien de vérification a expiré.");

    await this.db.$transaction([
      this.db.emailVerificationToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      this.db.user.update({ where: { id: record.userId }, data: { emailVerified: true, emailVerifiedAt: new Date() } }),
    ]);
  }

  /** Always resolves the same way regardless of whether the account exists or is already verified — avoids email enumeration. */
  async resendVerification(email: string): Promise<void> {
    const user = await this.db.user.findUnique({ where: { email } });
    if (!user || user.emailVerified) return;

    await this.db.emailVerificationToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    await this.issueEmailVerification(user.id, user.email, user.firstName);
  }

  async login(input: LoginRequest, userAgent?: string): Promise<{ user: AuthUserDto; refreshToken: string }> {
    const user = await this.db.user.findUnique({ where: { email: input.email } });
    // A Google-created account has no password of its own yet (its hash is
    // random): say so instead of a puzzling "wrong password".
    if (user && !user.hasPassword && user.isActive) {
      throw AppError.unauthorized("PASSWORD_NOT_SET", PASSWORD_NOT_SET_MESSAGE);
    }
    if (!user || !(await this.passwords.verify(user.passwordHash, input.password))) {
      throw AppError.unauthorized("INVALID_CREDENTIALS", "Adresse e-mail ou mot de passe incorrect.");
    }
    if (!user.isActive) {
      throw AppError.forbidden("ACCOUNT_DISABLED", "Ce compte a été désactivé.");
    }
    if (!user.emailVerified) {
      throw AppError.forbidden("EMAIL_NOT_VERIFIED", "Veuillez confirmer votre adresse e-mail avant de vous connecter.");
    }

    const refreshToken = await this.issueSession(user.id, userAgent);
    return { user: toAuthUserDto(user), refreshToken };
  }

  /** Opens a refresh-token session (login, Google sign-in, password change). */
  async issueSession(userId: string, userAgent?: string): Promise<string> {
    const { token, hash } = this.tokens.generateOpaqueToken();
    await this.db.session.create({
      data: { id: createId(), userId, tokenHash: hash, expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS), userAgent },
    });
    return token;
  }

  async refresh(refreshToken: string): Promise<{ accessToken: string; refreshToken: string; expiresIn: number }> {
    const session = await this.db.session.findUnique({
      where: { tokenHash: this.tokens.hashToken(refreshToken) },
      include: { user: true },
    });

    // A disabled or deleted account can't extend a session it still holds.
    if (!session || session.expiresAt < new Date() || !session.user.isActive) {
      throw AppError.unauthorized("SESSION_INVALID", "Session invalide ou expirée.");
    }

    // Grace period: several of apps/web's own concurrent requests can present
    // this same (soon-to-be-rotated) token at once — the BFF caches the
    // minted access token precisely to avoid this, but a request aborted
    // mid-flight by a fast client-side navigation can still lose its own
    // cookie write after the rotation below already committed server-side
    // (reproduced live). Treating a *just*-rotated token as replayable for a
    // few seconds lets that caller's retry recover instead of being
    // permanently locked out. Scoped to `ROTATED` only — a token revoked by
    // logout/logout-all/password-reset must never become refreshable again,
    // grace period or not (see `SessionRevokedReason`'s own doc comment).
    const now = Date.now();
    const rotatedAt = session.revokedReason === "ROTATED" ? session.revokedAt : null;
    const isRotationGrace = rotatedAt !== null && now - rotatedAt.getTime() <= REFRESH_GRACE_PERIOD_MS;

    // Lost response, found out later: the client still holds a rotated token
    // because the rotation's answer never reached it — so it never used that
    // token's successor. A successor still live (never rotated itself) proves
    // exactly that; the session carries on instead of dying. A successor
    // already used means two holders of the same session: refused (replay).
    let supersededSuccessorId: string | null = null;
    if (session.revokedAt && !isRotationGrace) {
      const successor = rotatedAt && session.replacedById ? await this.db.session.findUnique({ where: { id: session.replacedById } }) : null;
      if (!successor || successor.revokedAt || successor.expiresAt < new Date(now)) {
        throw AppError.unauthorized("SESSION_INVALID", "Session invalide ou expirée.");
      }
      supersededSuccessorId = successor.id;
    }

    // Rotation: the used row is revoked and points at its replacement — a
    // replayed refresh token is only ever accepted under the two rules above.
    const { token: nextRefreshToken, hash } = this.tokens.generateOpaqueToken();
    const nextId = createId();
    const rotated = { revokedAt: new Date(now), revokedReason: "ROTATED" as const, replacedById: nextId };
    await this.db.$transaction([
      this.db.session.create({
        data: { id: nextId, userId: session.userId, tokenHash: hash, expiresAt: new Date(now + REFRESH_TOKEN_TTL_MS), userAgent: session.userAgent },
      }),
      session.revokedAt
        ? this.db.session.update({ where: { id: session.id }, data: { replacedById: nextId } })
        : this.db.session.update({ where: { id: session.id }, data: rotated }),
      // Never delivered (that is the premise): no successor link, so presenting it later is a plain refusal.
      ...(supersededSuccessorId ? [this.db.session.update({ where: { id: supersededSuccessorId }, data: { ...rotated, replacedById: null } })] : []),
    ]);

    const { token: accessToken, expiresIn } = this.tokens.signAccessToken({
      sub: session.user.id,
      role: session.user.role,
      emailVerified: session.user.emailVerified,
    });

    return { accessToken, refreshToken: nextRefreshToken, expiresIn };
  }

  async logout(refreshToken: string): Promise<void> {
    await this.db.session.updateMany({
      where: { tokenHash: this.tokens.hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: "LOGOUT" },
    });
  }

  async logoutAll(userId: string): Promise<void> {
    await this.db.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: "LOGOUT_ALL" },
    });
  }

  /** Always resolves the same way regardless of whether the account exists — avoids email enumeration. */
  async forgotPassword(email: string): Promise<void> {
    const user = await this.db.user.findUnique({ where: { email } });
    if (!user) return;

    await this.db.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } });

    const { token, hash } = this.tokens.generateOpaqueToken();
    await this.db.passwordResetToken.create({
      data: { id: createId(), userId: user.id, tokenHash: hash, expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS) },
    });
    await this.mailer.sendPasswordResetEmail(user.email, user.firstName, token);
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const record = await this.db.passwordResetToken.findUnique({ where: { tokenHash: this.tokens.hashToken(token) } });

    if (!record) throw AppError.badRequest("TOKEN_INVALID", "Lien de réinitialisation invalide.");
    if (record.usedAt) throw AppError.badRequest("TOKEN_ALREADY_USED", "Ce lien de réinitialisation a déjà été utilisé.");
    if (record.expiresAt < new Date()) throw AppError.badRequest("TOKEN_EXPIRED", "Ce lien de réinitialisation a expiré.");

    const passwordHash = await this.passwords.hash(newPassword);

    await this.db.$transaction([
      this.db.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      this.db.user.update({ where: { id: record.userId }, data: { passwordHash, hasPassword: true, passwordChangedAt: new Date() } }),
      // A changed password invalidates every existing session, everywhere.
      this.db.session.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date(), revokedReason: "PASSWORD_RESET" },
      }),
    ]);
  }

  /**
   * From the account page: the current password is required. Every session
   * is signed out (a stolen one too) and the caller gets a fresh one, so the
   * person changing it stays signed in.
   */
  async changePassword(userId: string, input: ChangePasswordRequest, userAgent?: string): Promise<{ refreshToken: string }> {
    const user = await this.db.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) throw AppError.unauthorized("SESSION_INVALID", "Session invalide ou expirée.");
    if (!user.hasPassword) throw AppError.badRequest("PASSWORD_NOT_SET", PASSWORD_NOT_SET_MESSAGE);
    if (!(await this.passwords.verify(user.passwordHash, input.currentPassword))) {
      throw AppError.badRequest("INVALID_PASSWORD", "Mot de passe actuel incorrect.", [{ field: "currentPassword", message: "Mot de passe incorrect." }]);
    }
    if (await this.passwords.verify(user.passwordHash, input.newPassword)) {
      throw AppError.badRequest("PASSWORD_UNCHANGED", "Choisissez un mot de passe différent de l'actuel.", [{ field: "newPassword", message: "Identique à l'actuel." }]);
    }

    const passwordHash = await this.passwords.hash(input.newPassword);
    await this.db.$transaction([
      this.db.user.update({ where: { id: userId }, data: { passwordHash, passwordChangedAt: new Date() } }),
      this.db.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: "PASSWORD_CHANGED" } }),
    ]);
    return { refreshToken: await this.issueSession(userId, userAgent) };
  }

  async me(userId: string): Promise<AuthUserDto> {
    const user = await this.db.user.findUnique({ where: { id: userId } });
    if (!user) throw AppError.notFound("USER_NOT_FOUND", "Utilisateur introuvable.");
    return toAuthUserDto(user);
  }
}
