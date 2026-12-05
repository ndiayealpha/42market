import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { PUSH_CONFIG, PUSH_SENDER, pushConfigFromEnv, webPushSender } from "./push-sender.js";
import { PushController } from "./push.controller.js";
import { PushService } from "./push.service.js";

/** Browser notifications (web push, VAPID). Override PUSH_CONFIG / PUSH_SENDER in tests. */
@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [PushController],
  providers: [PushService, { provide: PUSH_CONFIG, useFactory: pushConfigFromEnv }, { provide: PUSH_SENDER, useValue: webPushSender }],
  exports: [PushService],
})
export class PushModule {}
