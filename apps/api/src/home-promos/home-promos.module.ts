import { Module } from "@nestjs/common";

import { AdminGuard } from "../admin/admin.guard.js";
import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { ZonesModule } from "../zones/zones.module.js";
import { AdminHomePromosController, HomePromosController } from "./home-promos.controller.js";
import { HomePromoStatsService } from "./home-promo-stats.service.js";
import { HomePromosService } from "./home-promos.service.js";

/** The home page's "Offres en cours & Arrivages" rail: public read, admin management. */
@Module({
  imports: [PrismaModule, AuthModule, ZonesModule],
  controllers: [HomePromosController, AdminHomePromosController],
  providers: [HomePromosService, HomePromoStatsService, AdminGuard],
})
export class HomePromosModule {}
