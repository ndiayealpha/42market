import type { Prisma } from "@42markets/db";

/** `shops.location` is a PostGIS column the generated Client can't write — the one raw UPDATE every caller shares. */
export async function setShopLocation(db: Prisma.TransactionClient, shopId: string, point: { latitude: number; longitude: number }): Promise<void> {
  await db.$executeRaw`UPDATE shops SET location = ST_SetSRID(ST_MakePoint(${point.longitude}, ${point.latitude}), 4326) WHERE id = ${shopId}`;
}
