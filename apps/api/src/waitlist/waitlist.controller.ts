import { Body, Controller, HttpCode, HttpStatus, Post, UseFilters } from "@nestjs/common";
import { type JoinWaitlistRequest, joinWaitlistSchema, type WaitlistTokenRequest, waitlistTokenSchema } from "@42markets/contracts";

import { throttleLimit } from "../auth/auth.controller.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { WaitlistService } from "./waitlist.service.js";

// See app.module.ts's comment on this same dynamic import.
const { Throttle } = await import("@nestjs/throttler");

/** PUBLIC — the waitlist needs no account. Joining sends an e-mail: throttled hard. */
@Controller("api/v1/waitlist")
@UseFilters(AppExceptionFilter)
export class WaitlistController {
  constructor(private readonly waitlist: WaitlistService) {}

  /** Same answer whether the address is new, pending or already confirmed. */
  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ default: { limit: throttleLimit(5), ttl: 60_000 } })
  async join(@Body(new ZodValidationPipe(joinWaitlistSchema)) body: JoinWaitlistRequest) {
    await this.waitlist.join(body);
    return { success: true, message: "Vérifiez votre boîte mail pour confirmer votre inscription.", data: {} };
  }

  @Post("confirm")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: throttleLimit(10), ttl: 60_000 } })
  async confirm(@Body(new ZodValidationPipe(waitlistTokenSchema)) body: WaitlistTokenRequest) {
    return { success: true, message: "Inscription confirmée.", data: await this.waitlist.confirm(body.token) };
  }

  @Post("unsubscribe")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: throttleLimit(10), ttl: 60_000 } })
  async unsubscribe(@Body(new ZodValidationPipe(waitlistTokenSchema)) body: WaitlistTokenRequest) {
    await this.waitlist.unsubscribe(body.token);
    return { success: true, message: "Vous êtes désinscrit.", data: {} };
  }
}
