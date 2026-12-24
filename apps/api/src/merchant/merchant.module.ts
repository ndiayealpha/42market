import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module.js";
import { NotificationsModule } from "../notifications/notifications.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { PushModule } from "../push/push.module.js";
import { MerchantCatalogService } from "./merchant-catalog.service.js";
import { MerchantDashboardService } from "./merchant-dashboard.service.js";
import { MerchantOrdersService } from "./merchant-orders.service.js";
import { MeController, MerchantController } from "./merchant.controller.js";
import { GeocodingService } from "../admin/geocoding.service.js";
import { MerchantProfileService } from "./merchant-profile.service.js";
import { InvitationController, TeamController } from "./team.controller.js";
import { TeamService } from "./team.service.js";
import { MerchantStockService } from "./merchant-stock.service.js";
import { ShopAccessGuard } from "./shop-access.js";
import { ShopReadinessService } from "./shop-readiness.js";

@Module({
  imports: [PrismaModule, AuthModule, NotificationsModule, PushModule],
  controllers: [
    MeController,
    MerchantController,
    TeamController,
    InvitationController,
  ],
  providers: [
    GeocodingService,
    MerchantProfileService,
    MerchantDashboardService,
    MerchantStockService,
    MerchantCatalogService,
    MerchantOrdersService,
    ShopAccessGuard,
    TeamService,
    ShopReadinessService,
  ],
})
export class MerchantModule {}
