import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { PushModule } from "../push/push.module.js";
import { NotificationsController } from "./notifications.controller.js";
import { NotificationsService } from "./notifications.service.js";
import { OrderNotifier } from "./order-notifier.js";

@Module({
  imports: [PrismaModule, AuthModule, PushModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, OrderNotifier],
  // Orders (customer cancel, expiry, reminders) and the merchant back-office notify through it.
  exports: [OrderNotifier],
})
export class NotificationsModule {}
