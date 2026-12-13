import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module.js";
import { NotificationsModule } from "../notifications/notifications.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { OrderLifecycleService } from "./order-lifecycle.js";
import { OrdersController } from "./orders.controller.js";
import { OrdersService } from "./orders.service.js";
import { PlatformModule } from "../platform/platform.module.js";

@Module({
  imports: [PrismaModule, AuthModule, NotificationsModule, PlatformModule],
  controllers: [OrdersController],
  providers: [OrdersService, OrderLifecycleService],
  // apps/worker runs the expiry sweep through this same service.
  exports: [OrderLifecycleService],
})
export class OrdersModule {}
