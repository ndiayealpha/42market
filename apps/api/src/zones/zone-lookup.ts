import type { Prisma } from "@42markets/db";

export interface ZoneMatch {
  id: string;
  slug: string;
  name: string;
}

/**
 * The active zone whose circle contains the point; on overlap the nearest
 * centre wins (then the slug, so the answer is stable). Null outside every
 * zone. Takes the client or a transaction. `center` is PostGIS: raw SQL.
 */
export async function findZoneForPoint(db: Pick<Prisma.TransactionClient, "$queryRaw">, latitude: number, longitude: number): Promise<ZoneMatch | null> {
  const [zone] = await db.$queryRaw<ZoneMatch[]>`
    SELECT z.id, z.slug, z.name
    FROM zones z, (SELECT ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography AS point) p
    WHERE z.is_active AND ST_DWithin(z.center, p.point, z.radius_km * 1000)
    ORDER BY ST_Distance(z.center, p.point), z.slug
    LIMIT 1`;
  return zone ?? null;
}
