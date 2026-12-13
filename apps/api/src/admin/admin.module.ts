import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { AdminController } from "./admin.controller.js";
import { AdminGuard } from "./admin.guard.js";
import { WaitlistModule } from "../waitlist/waitlist.module.js";
import { ShopReadinessService } from "../merchant/shop-readiness.js";
import { AdminService } from "./admin.service.js";
import { AdminPlatformController } from "./admin-platform.controller.js";
import { AdminPlatformService } from "./admin-platform.service.js";
import { GeocodingService } from "./geocoding.service.js";
import { PlatformModule } from "../platform/platform.module.js";

@Module({
  imports: [PrismaModule, AuthModule, WaitlistModule, PlatformModule],
  controllers: [AdminController, AdminPlatformController],
  providers: [AdminService, AdminPlatformService, AdminGuard, GeocodingService, ShopReadinessService],
})
export class AdminModule {}
