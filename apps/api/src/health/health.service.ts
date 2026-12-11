import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import { healthResponseSchema, type HealthResponse } from "@42markets/contracts";
import { Redis } from "ioredis";

import { PrismaService } from "../prisma/prisma.service.js";

const CHECK_TIMEOUT_MS = 2000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("health check timed out")), ms)),
  ]);
}

@Injectable()
export class HealthService implements OnModuleDestroy {
  // `retryStrategy: () => null` is essential, not just tidy: without it ioredis
  // retries connecting forever in the background on every failed check, which
  // leaves dangling timers that keep the process (and any Jest run) alive long
  // after `withTimeout` below has already resolved/rejected the request.
  private readonly redis = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379", {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    connectTimeout: CHECK_TIMEOUT_MS,
    retryStrategy: () => null,
  });

  constructor(private readonly prisma: PrismaService) {}

  async onModuleDestroy() {
    this.redis.disconnect();
  }

  async check(): Promise<HealthResponse> {
    const [postgres, redis] = await Promise.allSettled([
      withTimeout(this.prisma.client.$queryRaw`SELECT 1`, CHECK_TIMEOUT_MS),
      withTimeout(this.redis.ping(), CHECK_TIMEOUT_MS),
    ]);

    return healthResponseSchema.parse({
      status: postgres.status === "fulfilled" && redis.status === "fulfilled" ? "ok" : "error",
      checks: {
        postgres: postgres.status === "fulfilled" ? "ok" : "error",
        redis: redis.status === "fulfilled" ? "ok" : "error",
      },
    });
  }
}
