import { Module } from "@nestjs/common";
import { AppModule } from "@42markets/api";

import { PingModule } from "./queues/ping.module.js";

@Module({
  imports: [AppModule, PingModule],
})
export class WorkerModule {}
