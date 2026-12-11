import { Module } from "@nestjs/common";

import { AdminGuard } from "../admin/admin.guard.js";
import { AuthModule } from "../auth/auth.module.js";
import { ShopAccessGuard } from "../merchant/shop-access.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { AdminReviewsController, MerchantReviewsController, OrderReviewController, ShopReviewsController } from "./reviews.controller.js";
import { ReviewsService } from "./reviews.service.js";

/** Shop reviews: written by customers of collected orders, answered by the shop, moderated by the team. */
@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [OrderReviewController, ShopReviewsController, MerchantReviewsController, AdminReviewsController],
  providers: [ReviewsService, ShopAccessGuard, AdminGuard],
})
export class ReviewsModule {}
