import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import { prisma, type PrismaClient } from "@42markets/db";

/**
 * Deliberately does NOT eagerly `$connect()` in `onModuleInit`: Postgres being
 * slow or briefly unreachable would otherwise block the whole app from ever
 * binding its HTTP port. The adapter-based client connects lazily on first
 * query instead — `/health`'s own timeout-guarded check still reports it
 * accurately either way. Only the clean shutdown is handled here.
 */
@Injectable()
export class PrismaService implements OnModuleDestroy {
  readonly client: PrismaClient = prisma;

  async onModuleDestroy() {
    await this.client.$disconnect();
  }
}
