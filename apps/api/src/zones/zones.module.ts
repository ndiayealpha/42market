import { Module } from "@nestjs/common";

import { PrismaModule } from "../prisma/prisma.module.js";
import { ZonesController } from "./zones.controller.js";
import { ZonesService } from "./zones.service.js";

@Module({
  imports: [PrismaModule],
  controllers: [ZonesController],
  providers: [ZonesService],
  exports: [ZonesService],
})
export class ZonesModule {}
