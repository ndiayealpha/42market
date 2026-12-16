import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { MerchantApplicationsController, ShopsController } from "./shops.controller.js";
import { ShopsService } from "./shops.service.js";
import { SiretRegistryService } from "./siret-registry.service.js";
import { PlatformModule } from "../platform/platform.module.js";

@Module({
  imports: [PrismaModule, AuthModule, PlatformModule],
  controllers: [ShopsController, MerchantApplicationsController],
  providers: [ShopsService, SiretRegistryService],
})
export class ShopsModule {}
