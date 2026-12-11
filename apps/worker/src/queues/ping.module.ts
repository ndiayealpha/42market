import { Module } from "@nestjs/common";

import { PingQueueService } from "./ping-queue.service.js";

@Module({
  providers: [PingQueueService],
})
export class PingModule {}
