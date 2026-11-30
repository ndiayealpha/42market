import "reflect-metadata";

import { config } from "dotenv";
import { NestFactory } from "@nestjs/core";

// Single root .env for the whole monorepo (see /.env.example); CWD here is
// apps/api, where dotenv's default bare-`.env` lookup would never find it.
config({ path: new URL("../../../.env", import.meta.url) });

const { AppModule } = await import("./app.module.js");

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks(); // without this, OnModuleDestroy never fires on SIGTERM (Docker stop)
  await app.listen(process.env.API_PORT ?? 4000);
}

await bootstrap();
