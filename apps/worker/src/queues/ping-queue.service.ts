import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { Queue, Worker, type ConnectionOptions, type Job } from "bullmq";

const QUEUE_NAME = "ping";

/** `bullmq` takes a plain `{host, port}` (or an ioredis instance); it manages its own ioredis connections internally. */
export function redisConnection(): ConnectionOptions {
  const url = new URL(process.env.REDIS_URL ?? "redis://localhost:6379");
  return { host: url.hostname, port: Number(url.port || 6379) };
}

/**
 * Demonstration-only "ping" queue proving the worker's Redis/BullMQ wiring
 * end-to-end: one job is enqueued at boot and immediately consumed by this
 * same process's worker. Real producers/queues arrive with later features.
 */
@Injectable()
export class PingQueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PingQueueService.name);
  private queue?: Queue;
  private worker?: Worker;

  async onModuleInit() {
    const connection = redisConnection();
    this.queue = new Queue(QUEUE_NAME, { connection });
    this.worker = new Worker(
      QUEUE_NAME,
      async (job: Job) => {
        this.logger.log(`Processed "${QUEUE_NAME}" job ${job.id}: ${JSON.stringify(job.data)}`);
        return { pong: true, at: new Date().toISOString() };
      },
      { connection }
    );
    this.worker.on("ready", () => this.logger.log(`Worker listening on queue "${QUEUE_NAME}"`));

    await this.queue.add("demo", { message: "hello from apps/worker bootstrap" });
  }

  async onModuleDestroy() {
    await this.worker?.close();
    await this.queue?.close();
  }
}
