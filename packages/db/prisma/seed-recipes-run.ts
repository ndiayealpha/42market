/**
 * Inserts/refreshes ONLY the editorial recipes — for a database that already
 * holds data (the full seed also rewrites the demo shop and its products).
 *   pnpm --filter @42markets/db exec tsx prisma/seed-recipes-run.ts
 */
import { prisma } from "../src/client.js";
import { upsertSeedRecipes } from "./seed-recipes.js";

try {
  console.log("Recipes upserted:", await upsertSeedRecipes(prisma));
} finally {
  await prisma.$disconnect();
}
