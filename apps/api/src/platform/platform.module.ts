import { Module } from "@nestjs/common";

import { PrismaModule } from "../prisma/prisma.module.js";
import { PlatformController } from "./platform.controller.js";
import { PlatformRulesService } from "./platform-rules.service.js";

/** The platform's editable order rules — imported by every module that enforces them (orders, payments, shops, admin). */
@Module({
  imports: [PrismaModule],
  controllers: [PlatformController],
  providers: [PlatformRulesService],
  exports: [PlatformRulesService],
})
export class PlatformModule {}
