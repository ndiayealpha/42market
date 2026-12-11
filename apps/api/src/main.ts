import "reflect-metadata";

import { config } from "dotenv";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import helmet from "helmet";

// Single root .env for the whole monorepo (see /.env.example); CWD here is
// apps/api, where dotenv's default bare-`.env` lookup would never find it.
config({ path: new URL("../../../.env", import.meta.url) });

const { AppModule } = await import("./app.module.js");
const { trustProxySetting } = await import("./common/trusted-proxy.js");
const { DocumentBuilder, SwaggerModule } = await import("@nestjs/swagger");

async function bootstrap() {
  // rawBody: the Stripe webhook verifies its signature over the exact bytes
  // received (req.rawBody); JSON parsing of every other route is unchanged.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
  // Production: the client IP comes from X-Forwarded-For, set by the web
  // server / Caddy on the private network only (see common/trusted-proxy.ts).
  const trustProxy = trustProxySetting();
  if (trustProxy) app.set("trust proxy", trustProxy);
  app.enableShutdownHooks(); // without this, OnModuleDestroy never fires on SIGTERM (Docker stop)

  app.use(helmet());
  // Not load-bearing for auth itself — the browser never calls this API
  // directly for login/register/etc (see apps/web's auth-provider.ts, a
  // server-to-server call). Kept for any future endpoint a browser does
  // call directly.
  app.enableCors({ origin: process.env.FRONTEND_URL ?? "http://localhost:3000", credentials: true });

  const swaggerDocument = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle("42 Markets API").setVersion("1.0").addBearerAuth().build()
  );
  SwaggerModule.setup("api/docs", app, swaggerDocument);

  await app.listen(process.env.API_PORT ?? 4000);
}

await bootstrap();
