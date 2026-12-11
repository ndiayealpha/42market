import { Body, Controller, Delete, Get, Headers, HttpCode, HttpStatus, Patch, Post, UseFilters, UseGuards } from "@nestjs/common";
import {
  type ChangePasswordRequest,
  changePasswordRequestSchema,
  type DeleteAccountRequest,
  deleteAccountRequestSchema,
  type UpdateNotificationPreferencesRequest,
  updateNotificationPreferencesRequestSchema,
  updatePersonalInfoSchema,
} from "@42markets/contracts";
import type { z } from "zod";

import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { AccessTokenPayload } from "../auth/token.service.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { throttleLimit } from "../auth/auth.controller.js";
import { AuthService } from "../auth/auth.service.js";
import { AccountDeletionService } from "./account-deletion.service.js";
import { AccountService } from "./account.service.js";

// See app.module.ts's comment on this same dynamic import.
const { Throttle } = await import("@nestjs/throttler");

@Controller("api/v1/account")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard)
export class AccountController {
  constructor(
    private readonly account: AccountService,
    private readonly auth: AuthService,
    private readonly deletion: AccountDeletionService
  ) {}

  @Get("profile")
  async profile(@CurrentUser() user: AccessTokenPayload) {
    const data = await this.account.getProfile(user.sub);
    return { success: true, message: "OK", data };
  }

  @Get("settings")
  async settings(@CurrentUser() user: AccessTokenPayload) {
    const data = await this.account.getSettings(user.sub);
    return { success: true, message: "OK", data };
  }

  @Patch("notification-preferences")
  @HttpCode(HttpStatus.OK)
  async updateNotificationPreferences(
    @CurrentUser() user: AccessTokenPayload,
    @Body(new ZodValidationPipe(updateNotificationPreferencesRequestSchema)) body: UpdateNotificationPreferencesRequest
  ) {
    const data = await this.account.updateNotificationPreferences(user.sub, body);
    return { success: true, message: "Préférences mises à jour.", data };
  }

  @Get("personal-info")
  async personalInfo(@CurrentUser() user: AccessTokenPayload) {
    const data = await this.account.getPersonalInfo(user.sub);
    return { success: true, message: "OK", data };
  }

  @Patch("personal-info")
  @HttpCode(HttpStatus.OK)
  async updatePersonalInfo(@CurrentUser() user: AccessTokenPayload, @Body(new ZodValidationPipe(updatePersonalInfoSchema)) body: z.output<typeof updatePersonalInfoSchema>) {
    const data = await this.account.updatePersonalInfo(user.sub, body);
    return { success: true, message: "Informations enregistrées.", data };
  }

  /** Throttled: it checks a password. */
  @Post("password")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: throttleLimit(5), ttl: 60_000 } })
  async changePassword(
    @CurrentUser() user: AccessTokenPayload,
    @Body(new ZodValidationPipe(changePasswordRequestSchema)) body: ChangePasswordRequest,
    @Headers("user-agent") userAgent?: string
  ) {
    const data = await this.auth.changePassword(user.sub, body, userAgent);
    return { success: true, message: "Mot de passe modifié.", data };
  }

  /** RGPD access/portability — everything stored about the signed-in person. */
  @Get("export")
  async exportData(@CurrentUser() user: AccessTokenPayload) {
    const data = await this.deletion.exportData(user.sub);
    return { success: true, message: "OK", data };
  }

  /** RGPD erasure. Throttled: it checks a password. */
  @Delete()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: throttleLimit(5), ttl: 60_000 } })
  async deleteAccount(@CurrentUser() user: AccessTokenPayload, @Body(new ZodValidationPipe(deleteAccountRequestSchema)) body: DeleteAccountRequest) {
    await this.deletion.deleteAccount(user.sub, body.password);
    return { success: true, message: "Compte supprimé.", data: {} };
  }
}
