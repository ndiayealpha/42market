import { Body, Controller, HttpCode, HttpStatus, Post, UseFilters } from "@nestjs/common";
import { type StoreRecommendationParsed, storeRecommendationSchema } from "@42markets/contracts";

import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { StoreRecommendationService } from "./store-recommendation.service.js";

// See app.module.ts's comment on this same dynamic import.
const { Throttle } = await import("@nestjs/throttler");

/** PUBLIC — "Recommander une épicerie" needs no account. Throttled like the contact form: it sends an email per call. */
@Controller("api/v1/store-recommendations")
@UseFilters(AppExceptionFilter)
export class StoreRecommendationController {
  constructor(private readonly recommendations: StoreRecommendationService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async create(@Body(new ZodValidationPipe(storeRecommendationSchema)) body: StoreRecommendationParsed) {
    const recommendation = await this.recommendations.submit(body);
    return { success: true, message: "Recommandation transmise.", data: recommendation };
  }
}
