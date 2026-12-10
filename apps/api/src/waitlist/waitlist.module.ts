import { Module } from "@nestjs/common";

import { GeocodingService } from "../admin/geocoding.service.js";
import { AuthModule } from "../auth/auth.module.js";
import { GeoController } from "../geo/geo.controller.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { WaitlistController } from "./waitlist.controller.js";
import { WaitlistService } from "./waitlist.service.js";

/** Lot 6: the location picker's place search and the "no shop near me" waitlist. Public endpoints. */
@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [GeoController, WaitlistController],
  providers: [GeocodingService, WaitlistService],
  exports: [WaitlistService],
})
export class WaitlistModule {}
