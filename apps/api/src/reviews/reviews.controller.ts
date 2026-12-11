import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, UseFilters, UseGuards } from "@nestjs/common";
import {
  type AdminReviewsQuery,
  adminReviewsQuerySchema,
  type MerchantReplyRequest,
  merchantReplyRequestSchema,
  reviewRequestSchema,
  reviewsPageQuerySchema,
  type UpdateReviewStatusRequest,
  updateReviewStatusSchema,
} from "@42markets/contracts";
import type { z } from "zod";

import { AdminGuard } from "../admin/admin.guard.js";
import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { AccessTokenPayload } from "../auth/token.service.js";
import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { CurrentShop, RequireShopPermission, type ShopAccess, ShopAccessGuard } from "../merchant/shop-access.js";
import { ReviewsService } from "./reviews.service.js";

type PageQuery = z.infer<typeof reviewsPageQuerySchema>;

/** The customer's review of one of their orders (collected orders only). */
@Controller("api/v1/orders/:orderId/review")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard)
export class OrderReviewController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  async get(@CurrentUser() user: AccessTokenPayload, @Param("orderId") orderId: string) {
    return { success: true, message: "OK", data: await this.reviews.getForOrder(user.sub, orderId) };
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  async upsert(
    @CurrentUser() user: AccessTokenPayload,
    @Param("orderId") orderId: string,
    @Body(new ZodValidationPipe(reviewRequestSchema)) body: z.output<typeof reviewRequestSchema>
  ) {
    return { success: true, message: "Merci pour votre avis !", data: await this.reviews.upsertForOrder(user.sub, orderId, body) };
  }
}

/** Anyone: a shop's published reviews. */
@Controller("api/v1/shops/:slug/reviews")
@UseFilters(AppExceptionFilter)
export class ShopReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  async list(@Param("slug") slug: string, @Query(new ZodValidationPipe(reviewsPageQuerySchema)) query: PageQuery) {
    return { success: true, message: "OK", data: await this.reviews.listForShop(slug, query) };
  }
}

/** The shop team: read every review, answer each one once (owner/manager). */
@Controller("api/v1/merchant/shops/:shopId/reviews")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard, ShopAccessGuard)
export class MerchantReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  @RequireShopPermission("profile:read")
  async list(@CurrentShop() access: ShopAccess, @Query(new ZodValidationPipe(reviewsPageQuerySchema)) query: PageQuery) {
    return { success: true, message: "OK", data: await this.reviews.listForMerchant(access.shopId, query) };
  }

  @Post(":reviewId/reply")
  @HttpCode(HttpStatus.OK)
  @RequireShopPermission("profile:write")
  async reply(@CurrentShop() access: ShopAccess, @Param("reviewId") reviewId: string, @Body(new ZodValidationPipe(merchantReplyRequestSchema)) body: MerchantReplyRequest) {
    return { success: true, message: "Réponse publiée.", data: await this.reviews.reply(access.shopId, reviewId, body.reply) };
  }
}

/** Platform team: moderation. */
@Controller("api/v1/admin/reviews")
@UseFilters(AppExceptionFilter)
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  async list(@Query(new ZodValidationPipe(adminReviewsQuerySchema)) query: AdminReviewsQuery) {
    return { success: true, message: "OK", data: await this.reviews.listForAdmin(query) };
  }

  @Patch(":id")
  async setStatus(@Param("id") id: string, @Body(new ZodValidationPipe(updateReviewStatusSchema)) body: UpdateReviewStatusRequest) {
    const data = await this.reviews.setStatus(id, body.status);
    return { success: true, message: body.status === "HIDDEN" ? "Avis masqué." : "Avis republié.", data };
  }
}
