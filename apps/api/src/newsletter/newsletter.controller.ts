import { Body, Controller, HttpCode, HttpStatus, Post, UseFilters } from "@nestjs/common";
import { type NewsletterSubscribeRequest, newsletterSubscribeSchema, type NewsletterUnsubscribeRequest, newsletterUnsubscribeSchema } from "@42markets/contracts";

import { throttleLimit } from "../auth/auth.controller.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { NewsletterService } from "./newsletter.service.js";

// See app.module.ts's comment on this same dynamic import.
const { Throttle } = await import("@nestjs/throttler");

/** PUBLIC — the footer newsletter needs no account. Subscribing sends an e-mail: throttled hard. */
@Controller("api/v1/newsletter")
@UseFilters(AppExceptionFilter)
export class NewsletterController {
  constructor(private readonly newsletter: NewsletterService) {}

  /** Same answer whether the address is new, pending or already confirmed. */
  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ default: { limit: throttleLimit(5), ttl: 60_000 } })
  async subscribe(@Body(new ZodValidationPipe(newsletterSubscribeSchema)) body: NewsletterSubscribeRequest) {
    await this.newsletter.subscribe(body);
    return { success: true, message: "Vérifiez votre boîte mail pour confirmer votre inscription.", data: { subscribed: true } };
  }

  @Post("confirm")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: throttleLimit(10), ttl: 60_000 } })
  async confirm(@Body(new ZodValidationPipe(newsletterUnsubscribeSchema)) body: NewsletterUnsubscribeRequest) {
    return { success: true, message: "Inscription confirmée.", data: await this.newsletter.confirm(body.token) };
  }

  @Post("unsubscribe")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: throttleLimit(10), ttl: 60_000 } })
  async unsubscribe(@Body(new ZodValidationPipe(newsletterUnsubscribeSchema)) body: NewsletterUnsubscribeRequest) {
    await this.newsletter.unsubscribe(body.token);
    return { success: true, message: "Vous êtes désinscrit.", data: {} };
  }
}
