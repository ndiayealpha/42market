import { Body, Controller, Delete, Get, Headers, HttpCode, HttpStatus, Post, UseFilters, UseGuards } from "@nestjs/common";
import {
  type PushSubscriptionRequest,
  pushSubscriptionRequestSchema,
  type PushUnsubscribeRequest,
  pushUnsubscribeRequestSchema,
} from "@42markets/contracts";

import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { AccessTokenPayload } from "../auth/token.service.js";
import { AppError } from "../common/app-error.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { PushService } from "./push.service.js";

@Controller("api/v1/push")
@UseFilters(AppExceptionFilter)
export class PushController {
  constructor(private readonly push: PushService) {}

  /** PUBLIC — the browser needs the server's public key to subscribe. */
  @Get("config")
  config() {
    return { success: true, message: "OK", data: this.push.publicConfig() };
  }

  @Post("subscriptions")
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard)
  async subscribe(
    @CurrentUser() user: AccessTokenPayload,
    @Body(new ZodValidationPipe(pushSubscriptionRequestSchema)) body: PushSubscriptionRequest,
    @Headers("user-agent") userAgent?: string
  ) {
    if (!this.push.enabled) throw AppError.conflict("PUSH_DISABLED", "Les notifications navigateur ne sont pas encore disponibles.");
    await this.push.subscribe(user.sub, body, userAgent);
    return { success: true, message: "Notifications navigateur activées sur cet appareil.", data: {} };
  }

  @Delete("subscriptions")
  @UseGuards(JwtAuthGuard)
  async unsubscribe(@CurrentUser() user: AccessTokenPayload, @Body(new ZodValidationPipe(pushUnsubscribeRequestSchema)) body: PushUnsubscribeRequest) {
    await this.push.unsubscribe(user.sub, body.endpoint);
    return { success: true, message: "Notifications navigateur désactivées sur cet appareil.", data: {} };
  }
}
