import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { ContactController } from "./contact.controller.js";
import { ContactService } from "./contact.service.js";
import { StoreRecommendationController } from "./store-recommendation.controller.js";
import { StoreRecommendationService } from "./store-recommendation.service.js";

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [ContactController, StoreRecommendationController],
  providers: [ContactService, StoreRecommendationService],
})
export class ContactModule {}
