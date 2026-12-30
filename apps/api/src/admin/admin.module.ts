import { Module } from "@nestjs/common";

import { AccountModule } from "../account/account.module.js";
import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { AdminController } from "./admin.controller.js";
import { AdminCatalogImportController } from "./admin-catalog-import.controller.js";
import { AdminCatalogImportService } from "./admin-catalog-import.service.js";
import { AdminCatalogController } from "./admin-catalog.controller.js";
import { AdminCatalogEditService } from "./admin-catalog-edit.service.js";
import { AdminGuard } from "./admin.guard.js";
import { AdminDataController } from "./admin-data.controller.js";
import { AdminExportService } from "./admin-export.service.js";
import { WaitlistModule } from "../waitlist/waitlist.module.js";
import { NewsletterModule } from "../newsletter/newsletter.module.js";
import { ShopReadinessService } from "../merchant/shop-readiness.js";
import { AdminService } from "./admin.service.js";
import { AdminPlatformController } from "./admin-platform.controller.js";
import { AdminPlatformService } from "./admin-platform.service.js";
import { GeocodingService } from "./geocoding.service.js";
import { PlatformModule } from "../platform/platform.module.js";
import { ZonesModule } from "../zones/zones.module.js";
import { AdminZonesController } from "./admin-zones.controller.js";

@Module({
  imports: [PrismaModule, AuthModule, WaitlistModule, NewsletterModule, PlatformModule, ZonesModule, AccountModule],
  controllers: [AdminController, AdminPlatformController, AdminCatalogImportController, AdminCatalogController, AdminZonesController, AdminDataController],
  providers: [AdminService, AdminPlatformService, AdminCatalogImportService, AdminCatalogEditService, AdminGuard, GeocodingService, ShopReadinessService, AdminExportService],
})
export class AdminModule {}
