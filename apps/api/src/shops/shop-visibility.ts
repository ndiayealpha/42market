import type { Prisma } from "@42markets/db";

/**
 * Shops customers can see: approved by the team (ACTIVE) and opened by their
 * owner once ready (`openedAt`). A paused shop stays listed — it only stops
 * taking new orders (see `ordersPausedAt`).
 */
export const LISTED_SHOP = { status: "ACTIVE", openedAt: { not: null } } satisfies Prisma.ShopWhereInput;
