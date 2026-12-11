import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { OrderLifecycleService } from "@42markets/api";
import { Queue, Worker } from "bullmq";

import { runSweeps } from "./order-sweeps.js";
import { redisConnection } from "./ping-queue.service.js";

const QUEUE_NAME = "order-expiry";
const SCHEDULER_ID = "order-expiry-sweep";
/**
 * How often open orders are looked at: new orders past their acceptance
 * deadline (ORDER_ACCEPTANCE_MINUTES — the customer shouldn't wait long
 * after it to learn the order is off, hence every minute), pickup reminders
 * (due PICKUP_REMINDER_LEAD_MINUTES before a window closes) and expiry
 * (ORDER_EXPIRY_GRACE_HOURS after the window). Each sweep is one indexed query when idle.
 */
export const SWEEP_EVERY_MS = 60_000;

/**
 * Reminds customers whose order closes soon, and releases the stock of
 * orders nobody came to collect or nobody at the shop accepted: a BullMQ job
 * scheduler runs `OrderLifecycleService.expireUnaccepted`,
 * `sendPickupReminders`, `expireOverdue` and `expireUnpaid` (abandoned card
 * payments) every minute.
 * `upsertJobScheduler` is idempotent — several worker replicas (or
 * restarts) still produce one schedule, and the sweep itself is race-safe.
 */
@Injectable()
export class OrderExpiryQueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OrderExpiryQueueService.name);
  private queue?: Queue;
  private worker?: Worker;

  constructor(private readonly lifecycle: OrderLifecycleService) {}

  async onModuleInit() {
    const connection = redisConnection();
    this.queue = new Queue(QUEUE_NAME, { connection });
    this.worker = new Worker(
      QUEUE_NAME,
      async () => {
        return runSweeps(this.lifecycle, new Date(), this.logger);
      },
      { connection }
    );
    this.worker.on("failed", (_job, error) => this.logger.error(`Order expiry sweep failed: ${error.message}`));

    await this.queue.upsertJobScheduler(SCHEDULER_ID, { every: SWEEP_EVERY_MS }, { name: "sweep", opts: { removeOnComplete: 100, removeOnFail: 100 } });
    // The schedule fires on the next 5-min boundary: one sweep right away
    // catches up on whatever expired while the worker was down.
    await this.queue.add("sweep-on-boot", {}, { removeOnComplete: 100, removeOnFail: 100 });
    this.logger.log(`Order expiry sweep scheduled every ${SWEEP_EVERY_MS / 60_000} min (plus one now)`);
  }

  async onModuleDestroy() {
    await this.worker?.close();
    await this.queue?.close();
  }
}
