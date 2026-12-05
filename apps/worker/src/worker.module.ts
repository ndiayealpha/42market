import { Module } from "@nestjs/common";
import { AppModule } from "@42markets/api";

import { OrderExpiryModule } from "./queues/order-expiry.module.js";
import { PingModule } from "./queues/ping.module.js";

@Module({
  imports: [AppModule, PingModule, OrderExpiryModule],
})
export class WorkerModule {}
