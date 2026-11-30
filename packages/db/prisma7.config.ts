import { config } from "dotenv";
import { defineConfig, env } from "prisma/config";

// Single root-level .env for the whole monorepo (see .env.example) — loaded by
// explicit path since pnpm runs this package's scripts with CWD=packages/db,
// where dotenv's default bare `.env` lookup would never find it.
config({ path: new URL("../../.env", import.meta.url) });

// Prisma 7 config: Migrate/Studio/seed read the connection URL from here, not
// from `datasource { url = ... }` in schema.prisma (removed in v7). The
// runtime `PrismaClient` is unrelated — it takes its own `DATABASE_URL`
// through a driver adapter, see src/client.ts.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
