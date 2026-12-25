import type { Prisma } from "@42markets/db";

import { findZoneForPoint } from "../zones/zone-lookup.js";

/**
 * `shops.location` is a PostGIS column the generated Client can't write — the one raw UPDATE every caller shares.
 * A shop with no zone yet joins the one containing its point (a placed shop keeps its zone: the team may have chosen it).
 */
export async function setShopLocation(db: Prisma.TransactionClient, shopId: string, point: { latitude: number; longitude: number }): Promise<void> {
  await db.$executeRaw`UPDATE shops SET location = ST_SetSRID(ST_MakePoint(${point.longitude}, ${point.latitude}), 4326) WHERE id = ${shopId}`;
  const zone = await findZoneForPoint(db, point.latitude, point.longitude);
  if (zone) await db.shop.updateMany({ where: { id: shopId, zoneId: null }, data: { zoneId: zone.id } });
}
