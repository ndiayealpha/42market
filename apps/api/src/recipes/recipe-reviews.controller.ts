import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, UseFilters, UseGuards } from "@nestjs/common";
import { recipeReviewRequestSchema, recipeReviewsQuerySchema } from "@42markets/contracts";
import type { z } from "zod";

import { throttleLimit } from "../auth/auth.controller.js";
import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { AccessTokenPayload } from "../auth/token.service.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { RecipeReviewsService } from "./recipe-reviews.service.js";

// See app.module.ts's comment on this same dynamic import.
const { Throttle } = await import("@nestjs/throttler");

/** A recipe's customer reviews: the list is public, writing needs an account. */
@Controller("api/v1/recipes/:slug/reviews")
@UseFilters(AppExceptionFilter)
export class RecipeReviewsController {
  constructor(private readonly reviews: RecipeReviewsService) {}

  @Get()
  async list(@Param("slug") slug: string, @Query(new ZodValidationPipe(recipeReviewsQuerySchema)) query: z.output<typeof recipeReviewsQuerySchema>) {
    return { success: true, message: "OK", data: await this.reviews.list(slug, query) };
  }

  /** Creates the caller's review, or replaces it. */
  @Post()
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: throttleLimit(10), ttl: 60_000 } })
  async submit(
    @CurrentUser() user: AccessTokenPayload,
    @Param("slug") slug: string,
    @Body(new ZodValidationPipe(recipeReviewRequestSchema)) body: z.output<typeof recipeReviewRequestSchema>,
  ) {
    return { success: true, message: "Merci pour votre avis !", data: await this.reviews.submit(user.sub, slug, body) };
  }
}
