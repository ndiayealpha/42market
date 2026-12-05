import { Module } from "@nestjs/common";
import { OrdersModule } from "@42markets/api";

import { OrderExpiryQueueService } from "./order-expiry-queue.service.js";

@Module({
  imports: [OrdersModule],
  providers: [OrderExpiryQueueService],
})
export class OrderExpiryModule {}
