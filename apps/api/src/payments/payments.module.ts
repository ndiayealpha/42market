import { Global, Module } from "@nestjs/common";

import { NotificationsModule } from "../notifications/notifications.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { PaymentGateway, StripePaymentGateway } from "./payment-gateway.js";
import { PaymentsController } from "./payments.controller.js";
import { PaymentsService } from "./payments.service.js";
import { PlatformModule } from "../platform/platform.module.js";

/**
 * Card payments (Stripe Checkout). Global: orders (checkout, cancellation,
 * expiry) and the merchant back-office (capture at pickup, refusal) use
 * `PaymentsService` / `PaymentGateway` without importing this module.
 */
@Global()
@Module({
  imports: [PrismaModule, NotificationsModule, PlatformModule],
  controllers: [PaymentsController],
  providers: [{ provide: PaymentGateway, useClass: StripePaymentGateway }, PaymentsService],
  exports: [PaymentGateway, PaymentsService],
})
export class PaymentsModule {}
