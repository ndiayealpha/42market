import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseFilters, UseGuards } from "@nestjs/common";
import { type MerchantApplicationRequest, merchantApplicationRequestSchema, siretSchema } from "@42markets/contracts";

import { throttleLimit } from "../auth/auth.controller.js";
import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { AccessTokenPayload } from "../auth/token.service.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { ShopsService } from "./shops.service.js";
import { SiretRegistryService } from "./siret-registry.service.js";

// See app.module.ts's comment on this same dynamic import — static would
// crash ts-jest's ESM test harness specifically.
const { Throttle } = await import("@nestjs/throttler");

/** PUBLIC — the listing and fiche boutique are browsable before signing up. */
@Controller("api/v1/shops")
@UseFilters(AppExceptionFilter)
export class ShopsController {
  constructor(private readonly shops: ShopsService) {}

  @Get()
  async list() {
    const shops = await this.shops.listActive();
    return { success: true, message: "OK", data: { shops } };
  }

  @Get(":slug")
  async detail(@Param("slug") slug: string) {
    const shop = await this.shops.getActiveBySlug(slug);
    return { success: true, message: "OK", data: { shop } };
  }

  @Get(":slug/categories")
  async categories(@Param("slug") slug: string) {
    const categories = await this.shops.getCategories(slug);
    return { success: true, message: "OK", data: { categories } };
  }
}

/**
 * AUTHENTICATED — the shop is created on the applicant's own account (one
 * account for personal + merchant spaces), so the creator can find it again
 * after logging out and back in.
 */
@Controller("api/v1/merchant-applications")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard)
export class MerchantApplicationsController {
  constructor(
    private readonly shops: ShopsService,
    private readonly siretRegistry: SiretRegistryService
  ) {}

  /** The form's live check, as the applicant types: is this SIRET a real, open establishment? */
  @Get("siret/:siret")
  @Throttle({ default: { limit: throttleLimit(20), ttl: 60_000 } })
  async checkSiret(@Param("siret", new ZodValidationPipe(siretSchema)) siret: string) {
    return { success: true, message: "OK", data: await this.siretRegistry.check(siret) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: throttleLimit(5), ttl: 60_000 } })
  async create(@CurrentUser() user: AccessTokenPayload, @Body(new ZodValidationPipe(merchantApplicationRequestSchema)) body: MerchantApplicationRequest) {
    const application = await this.shops.apply(user.sub, body);
    return { success: true, message: "Demande d'adhésion transmise.", data: application };
  }
}
