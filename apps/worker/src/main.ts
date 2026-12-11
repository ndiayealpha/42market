import "reflect-metadata";

import { config } from "dotenv";

// Single root .env for the whole monorepo (see /.env.example); CWD here is
// apps/worker, where dotenv's default bare-`.env` lookup would never find it.
config({ path: new URL("../../../.env", import.meta.url) });

const { NestFactory } = await import("@nestjs/core");
const { WorkerModule } = await import("./worker.module.js");

async function bootstrap() {
  // Standalone context (no HTTP server): the worker only consumes queues,
  // it reuses apps/api's AppModule (PrismaModule, etc.) as a workspace import
  // rather than duplicating a second Nest HTTP app for the same providers.
  const app = await NestFactory.createApplicationContext(WorkerModule);
  app.enableShutdownHooks();
}

await bootstrap();
