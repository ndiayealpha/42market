import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { MerchantApplicationsController, ShopsController } from "./shops.controller.js";
import { ShopsService } from "./shops.service.js";

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [ShopsController, MerchantApplicationsController],
  providers: [ShopsService],
})
export class ShopsModule {}
