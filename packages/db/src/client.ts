import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../generated/prisma/client.js";

/**
 * Prisma 7 requires a driver adapter — `new PrismaClient()` with no adapter
 * throws. One adapter/client per process: `apps/api`'s `PrismaService` and
 * `apps/worker` both import this singleton rather than constructing their own.
 */
function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set.");

  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

export const prisma = createPrismaClient();
