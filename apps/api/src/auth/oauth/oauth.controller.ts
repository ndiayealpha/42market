import { Body, Controller, Get, HttpCode, HttpStatus, Logger, Post, Req, UseFilters, UsePipes } from "@nestjs/common";
import {
  type GoogleAuthorizeRequest,
  googleAuthorizeRequestSchema,
  type GoogleCallbackRequest,
  googleCallbackRequestSchema,
} from "@42markets/contracts";
import type { Request } from "express";

import { AppError } from "../../common/app-error.js";
import { AppExceptionFilter } from "../../common/app-exception.filter.js";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { throttleLimit } from "../auth.controller.js";
import { GoogleIdTokenError } from "./google-id-token.js";
import { GoogleExchangeError, GoogleOAuthClient } from "./google-oauth.client.js";
import { GoogleSignInService } from "./google-sign-in.service.js";

const { Throttle } = await import("@nestjs/throttler");

/**
 * Called only by apps/web's route handlers (server to server), never by the
 * browser: the web app owns state/nonce/PKCE (signed cookie) and the session
 * cookies; this API owns the Google client secret and the accounts.
 */
@Controller("api/v1/auth/oauth")
@UseFilters(AppExceptionFilter)
export class OAuthController {
  private readonly logger = new Logger(OAuthController.name);

  constructor(
    private readonly google: GoogleOAuthClient,
    private readonly signIn: GoogleSignInService
  ) {}

  @Get("providers")
  providers() {
    return { success: true, message: "OK", data: { google: this.google.isConfigured() } };
  }

  @Post("google/authorize")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: throttleLimit(20), ttl: 60_000 } })
  @UsePipes(new ZodValidationPipe(googleAuthorizeRequestSchema))
  authorize(@Body() body: GoogleAuthorizeRequest) {
    this.assertEnabled();
    return { success: true, message: "OK", data: { url: this.google.authorizationUrl(body) } };
  }

  @Post("google/callback")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: throttleLimit(10), ttl: 60_000 } })
  @UsePipes(new ZodValidationPipe(googleCallbackRequestSchema))
  async callback(@Body() body: GoogleCallbackRequest, @Req() req: Request) {
    this.assertEnabled();
    let claims;
    try {
      claims = await this.google.exchangeCode(body);
    } catch (error) {
      if (error instanceof GoogleExchangeError || error instanceof GoogleIdTokenError) {
        this.logger.warn(`Google sign-in rejected: ${error.message}`);
        throw AppError.badRequest("GOOGLE_EXCHANGE_FAILED", "La connexion avec Google a échoué. Réessayez.");
      }
      throw error;
    }
    const data = await this.signIn.signIn(claims, req.headers["user-agent"]);
    return { success: true, message: "Connexion réussie.", data };
  }

  private assertEnabled(): void {
    if (!this.google.isConfigured()) throw AppError.notFound("GOOGLE_DISABLED", "La connexion avec Google n'est pas disponible.");
  }
}
