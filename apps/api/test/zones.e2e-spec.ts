import { readFileSync } from "node:fs";

import { createId } from "@paralleldrive/cuid2";

import { PrismaService } from "../src/prisma/prisma.service.js";
import { findZoneForPoint } from "../src/zones/zone-lookup.js";

/** The migration's backfill statement: everything from its comment to the end of the file. */
const MIGRATION = readFileSync(new URL("../../../packages/db/prisma/migrations/20261224150000_zones/migration.sql", import.meta.url), "utf8");
const BACKFILL = MIGRATION.slice(MIGRATION.indexOf('UPDATE "shops"'));

class Rollback extends Error {}

/**
 * Runs `work` in a transaction that is ALWAYS rolled back — nothing here
 * survives the test, existing shops and zones are never touched.
 */
async function rolledBack(prisma: PrismaService, work: (tx: Parameters<Parameters<PrismaService["client"]["$transaction"]>[0]>[0]) => Promise<void>) {
  await prisma.client
    .$transaction(async (tx) => {
      await work(tx);
      throw new Rollback();
    })
    .catch((error) => {
      if (!(error instanceof Rollback)) throw error;
    });
}

describe("zones (PostGIS)", () => {
  const prisma = new PrismaService();
  afterAll(() => prisma.onModuleDestroy());

  it("the migration seeds the three launch zones", async () => {
    const zones = await prisma.client.zone.findMany({ where: { slug: { in: ["saint-etienne", "rennes", "paris"] } }, select: { slug: true, radiusKm: true, isActive: true } });
    expect(zones.sort((a, b) => a.slug.localeCompare(b.slug))).toEqual([
      { slug: "paris", radiusKm: 30, isActive: true },
      { slug: "rennes", radiusKm: 25, isActive: true },
      { slug: "saint-etienne", radiusKm: 25, isActive: true },
    ]);
  });

  it("finds the zone containing a point — the circle's edge is 25 km from the centre", async () => {
    const at = async (latitude: number, longitude: number) => (await findZoneForPoint(prisma.client, latitude, longitude))?.slug ?? null;
    expect(await at(45.44, 4.39)).toBe("saint-etienne");
    expect(await at(48.11, -1.68)).toBe("rennes");
    expect(await at(48.85, 2.35)).toBe("paris");
    expect(await at(45.655, 4.3872)).toBe("saint-etienne"); // ~24 km north
    expect(await at(45.675, 4.3872)).toBeNull(); // ~26 km north
    expect(await at(43.3, 5.4)).toBeNull(); // Marseille
  });

  it("on overlap the nearest centre wins, and an inactive zone is ignored", async () => {
    await rolledBack(prisma, async (tx) => {
      const id = createId();
      await tx.$executeRaw`INSERT INTO zones (id, slug, name, center, radius_km) VALUES (${id}, 'test-overlap', 'Test', ST_SetSRID(ST_MakePoint(4.3872, 45.53), 4326)::geography, 50)`;
      expect((await findZoneForPoint(tx, 45.53, 4.39))?.slug).toBe("test-overlap");
      expect((await findZoneForPoint(tx, 45.44, 4.39))?.slug).toBe("saint-etienne");
      await tx.zone.update({ where: { id }, data: { isActive: false } });
      expect((await findZoneForPoint(tx, 45.53, 4.39))?.slug).toBe("saint-etienne");
    });
  });

  it("the migration's backfill gives each located shop the zone findZoneForPoint finds, and leaves the others unplaced", async () => {
    await rolledBack(prisma, async (tx) => {
      const points = { saintEtienne: [45.44, 4.39], rennes: [48.11, -1.68], paris: [48.85, 2.35], marseille: [43.3, 5.4], noLocation: null } as const;
      const ids: Record<string, string> = {};
      for (const [key, point] of Object.entries(points)) {
        ids[key] = createId();
        await tx.shop.create({ data: { id: ids[key], slug: `zone-backfill-${key.toLowerCase()}-${ids[key]}`, name: key, city: "Test" } });
        if (point) await tx.$executeRaw`UPDATE shops SET location = ST_SetSRID(ST_MakePoint(${point[1]}, ${point[0]}), 4326) WHERE id = ${ids[key]}`;
      }
      await tx.$executeRawUnsafe(BACKFILL);
      const zoneOf = async (key: string) => (await tx.shop.findUnique({ where: { id: ids[key] }, select: { zone: { select: { slug: true } } } }))?.zone?.slug ?? null;
      expect(await zoneOf("saintEtienne")).toBe("saint-etienne");
      expect(await zoneOf("rennes")).toBe("rennes");
      expect(await zoneOf("paris")).toBe("paris");
      expect(await zoneOf("marseille")).toBeNull();
      expect(await zoneOf("noLocation")).toBeNull();
    });
  });
});
