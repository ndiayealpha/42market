import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query, Req, UseFilters, UseGuards, UsePipes } from "@nestjs/common";
import {
  type ForgotPasswordRequest,
  forgotPasswordRequestSchema,
  type LoginRequest,
  loginRequestSchema,
  type LogoutRequest,
  logoutRequestSchema,
  type RefreshRequest,
  refreshRequestSchema,
  type RegisterRequest,
  registerRequestSchema,
  type ResendVerificationRequest,
  resendVerificationRequestSchema,
  type ResetPasswordRequest,
  resetPasswordRequestSchema,
  type VerifyEmailQuery,
  verifyEmailQuerySchema,
} from "@42markets/contracts";
import type { Request } from "express";

import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { AuthService } from "./auth.service.js";
import { CurrentUser } from "./decorators/current-user.decorator.js";
import { JwtAuthGuard } from "./guards/jwt-auth.guard.js";
import type { AccessTokenPayload } from "./token.service.js";

// See app.module.ts's comment on this same dynamic import — static would
// crash ts-jest's ESM test harness specifically.
const { Throttle } = await import("@nestjs/throttler");

// Overridable in tests only — see apps/api/test/jest.setup.mjs for why.
export function throttleLimit(defaultLimit: number): number {
  const override = process.env.AUTH_THROTTLE_TEST_OVERRIDE_LIMIT;
  return override ? Number(override) : defaultLimit;
}

@Controller("api/v1/auth")
@UseFilters(AppExceptionFilter)
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("register")
  @Throttle({ default: { limit: throttleLimit(5), ttl: 60_000 } })
  @UsePipes(new ZodValidationPipe(registerRequestSchema))
  async register(@Body() body: RegisterRequest) {
    const data = await this.auth.register(body);
    const message = data.user.emailVerified
      ? "Compte créé. Vous pouvez vous connecter."
      : "Compte créé. Vérifiez votre boîte e-mail pour l'activer.";
    return { success: true, message, data };
  }

  @Get("verify-email")
  @UsePipes(new ZodValidationPipe(verifyEmailQuerySchema))
  async verifyEmail(@Query() query: VerifyEmailQuery) {
    await this.auth.verifyEmail(query.token);
    return { success: true, message: "Adresse e-mail vérifiée avec succès.", data: {} };
  }

  @Post("resend-verification")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: throttleLimit(3), ttl: 60_000 } })
  @UsePipes(new ZodValidationPipe(resendVerificationRequestSchema))
  async resendVerification(@Body() body: ResendVerificationRequest) {
    await this.auth.resendVerification(body.email);
    return { success: true, message: "Si un compte existe pour cette adresse, un e-mail a été envoyé.", data: {} };
  }

  @Post("login")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: throttleLimit(5), ttl: 60_000 } })
  @UsePipes(new ZodValidationPipe(loginRequestSchema))
  async login(@Body() body: LoginRequest, @Req() req: Request) {
    const data = await this.auth.login(body, req.headers["user-agent"]);
    return { success: true, message: "Connexion réussie.", data };
  }

  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(refreshRequestSchema))
  async refresh(@Body() body: RefreshRequest) {
    const data = await this.auth.refresh(body.refreshToken);
    return { success: true, message: "Jeton rafraîchi.", data };
  }

  @Post("logout")
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(logoutRequestSchema))
  async logout(@Body() body: LogoutRequest) {
    await this.auth.logout(body.refreshToken);
    return { success: true, message: "Déconnecté.", data: {} };
  }

  @Post("logout-all")
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async logoutAll(@CurrentUser() user: AccessTokenPayload) {
    await this.auth.logoutAll(user.sub);
    return { success: true, message: "Déconnecté de tous les appareils.", data: {} };
  }

  @Post("forgot-password")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: throttleLimit(3), ttl: 60_000 } })
  @UsePipes(new ZodValidationPipe(forgotPasswordRequestSchema))
  async forgotPassword(@Body() body: ForgotPasswordRequest) {
    await this.auth.forgotPassword(body.email);
    return { success: true, message: "Si un compte existe pour cette adresse, un e-mail a été envoyé.", data: {} };
  }

  @Post("reset-password")
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(resetPasswordRequestSchema))
  async resetPassword(@Body() body: ResetPasswordRequest) {
    await this.auth.resetPassword(body.token, body.password);
    return { success: true, message: "Mot de passe réinitialisé avec succès.", data: {} };
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() user: AccessTokenPayload) {
    const data = { user: await this.auth.me(user.sub) };
    return { success: true, message: "OK", data };
  }
}
