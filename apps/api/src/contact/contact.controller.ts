import { Body, Controller, HttpCode, HttpStatus, Post, UseFilters } from "@nestjs/common";
import { type ContactRequestInput, contactRequestSchema } from "@42markets/contracts";

import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { ContactService } from "./contact.service.js";

// See app.module.ts's comment on this same dynamic import.
const { Throttle } = await import("@nestjs/throttler");

/** PUBLIC — "Contactez-nous" needs no account. Throttled hard: it sends an email per call. */
@Controller("api/v1/contact-requests")
@UseFilters(AppExceptionFilter)
export class ContactController {
  constructor(private readonly contact: ContactService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async create(@Body(new ZodValidationPipe(contactRequestSchema)) body: ContactRequestInput) {
    const request = await this.contact.submit(body);
    return { success: true, message: "Message transmis.", data: request };
  }
}
