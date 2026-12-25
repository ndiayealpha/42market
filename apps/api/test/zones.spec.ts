import { assignShopZoneSchema, createAdminZoneSchema, geoZoneQuerySchema, shopSummarySchema, updateAdminZoneSchema } from "@42markets/contracts";

import type { PlatformRulesService } from "../src/platform/platform-rules.service.js";
import type { PrismaService } from "../src/prisma/prisma.service.js";
import { ShopsService } from "../src/shops/shops.service.js";
import { setShopLocation } from "../src/shops/shop-location.js";
import { findZoneForPoint } from "../src/zones/zone-lookup.js";
import { ZonesService } from "../src/zones/zones.service.js";

const SAINT_ETIENNE = { id: "z1", slug: "saint-etienne", name: "Saint-Étienne" };

describe("findZoneForPoint", () => {
  it("returns the zone the SQL found, passing longitude before latitude (PostGIS order)", async () => {
    const calls: unknown[][] = [];
    const db = { $queryRaw: async (_strings: TemplateStringsArray, ...values: unknown[]) => (calls.push(values), [SAINT_ETIENNE]) };
    expect(await findZoneForPoint(db as never, 45.44, 4.39)).toEqual(SAINT_ETIENNE);
    expect(calls[0]).toEqual([4.39, 45.44]);
  });

  it("is null outside every zone", async () => {
    expect(await findZoneForPoint({ $queryRaw: async () => [] } as never, 43.3, 5.4)).toBeNull();
  });

  it("asks for active zones only, nearest centre first, with a stable tie-break", async () => {
    let text = "";
    await findZoneForPoint({ $queryRaw: async (strings: TemplateStringsArray) => ((text = strings.join("?")), []) } as never, 45, 4);
    expect(text).toMatch(/z\.is_active AND ST_DWithin\(z\.center, p\.point, z\.radius_km \* 1000\)/);
    expect(text).toMatch(/ORDER BY ST_Distance\(z\.center, p\.point\), z\.slug\s+LIMIT 1/);
  });
});

describe("setShopLocation", () => {
  function fakeTx(zone: typeof SAINT_ETIENNE | null) {
    const log: string[] = [];
    const updates: unknown[] = [];
    const tx = {
      $executeRaw: async () => void log.push("location"),
      $queryRaw: async () => (log.push("lookup"), zone ? [zone] : []),
      shop: { updateMany: async (args: unknown) => (log.push("zone"), updates.push(args)) },
    };
    return { tx, log, updates };
  }

  it("gives a shop with no zone the zone containing its point", async () => {
    const { tx, log, updates } = fakeTx(SAINT_ETIENNE);
    await setShopLocation(tx as never, "shop-1", { latitude: 45.44, longitude: 4.39 });
    expect(log).toEqual(["location", "lookup", "zone"]);
    // `zoneId: null` in the filter: a shop the team already placed keeps its zone.
    expect(updates).toEqual([{ where: { id: "shop-1", zoneId: null }, data: { zoneId: "z1" } }]);
  });

  it("leaves the shop unplaced when no zone contains the point", async () => {
    const { tx, updates } = fakeTx(null);
    await setShopLocation(tx as never, "shop-1", { latitude: 43.3, longitude: 5.4 });
    expect(updates).toEqual([]);
  });
});

describe("ZonesService", () => {
  const service = (zone: { findUnique: (args: { where: Record<string, string> }) => Promise<{ id: string } | null> }) => new ZonesService({ client: { zone } } as unknown as PrismaService);
  const input = { name: "Lyon", slug: "lyon", latitude: 45.76, longitude: 4.84, radiusKm: 20, isActive: true };

  it("refuses a slug another zone already uses (409)", async () => {
    await expect(service({ findUnique: async () => ({ id: "other" }) }).create(input)).rejects.toMatchObject({ status: 409 });
  });

  it("lets a zone keep its own slug on update, and 404s on an unknown id", async () => {
    await expect(service({ findUnique: async () => null }).update("nope", { name: "Lyon" })).rejects.toMatchObject({ status: 404 });
    // Own slug: found, but it is the zone itself — passes the slug check and reaches the (absent) transaction.
    await expect(service({ findUnique: async () => ({ id: "z9" }) }).update("z9", { slug: "lyon" })).rejects.not.toMatchObject({ status: 409 });
  });
});

describe("zone contracts", () => {
  it("validates the public lookup's bounds like the other geo endpoints", () => {
    expect(geoZoneQuerySchema.parse({ lat: "45.44", lng: "4.39" })).toEqual({ lat: 45.44, lng: 4.39 });
    expect(geoZoneQuerySchema.safeParse({ lat: "60", lng: "4" }).success).toBe(false);
    expect(geoZoneQuerySchema.safeParse({ lat: "45", lng: "20" }).success).toBe(false);
    expect(geoZoneQuerySchema.safeParse({ lat: "45" }).success).toBe(false);
  });

  it("creates a zone with a clean slug, a sane radius, active by default", () => {
    expect(createAdminZoneSchema.parse({ name: "Lyon", slug: "lyon", latitude: 45.76, longitude: 4.84, radiusKm: 20 }).isActive).toBe(true);
    expect(createAdminZoneSchema.safeParse({ name: "Lyon", slug: "Lyon Centre", latitude: 45.76, longitude: 4.84, radiusKm: 20 }).success).toBe(false);
    expect(createAdminZoneSchema.safeParse({ name: "Lyon", slug: "lyon", latitude: 45.76, longitude: 4.84, radiusKm: 0 }).success).toBe(false);
    expect(createAdminZoneSchema.safeParse({ name: "Lyon", slug: "lyon", latitude: 45.76, longitude: 4.84, radiusKm: 500 }).success).toBe(false);
  });

  it("updates part of a zone, never an empty patch or half a centre", () => {
    expect(updateAdminZoneSchema.safeParse({ radiusKm: 30 }).success).toBe(true);
    expect(updateAdminZoneSchema.safeParse({ isActive: false }).success).toBe(true);
    expect(updateAdminZoneSchema.safeParse({}).success).toBe(false);
    expect(updateAdminZoneSchema.safeParse({ latitude: 45.7 }).success).toBe(false);
    expect(updateAdminZoneSchema.safeParse({ latitude: 45.7, longitude: 4.8 }).success).toBe(true);
  });

  it("attaches a shop to a zone or detaches it", () => {
    expect(assignShopZoneSchema.parse({ zoneId: "z1" })).toEqual({ zoneId: "z1" });
    expect(assignShopZoneSchema.parse({ zoneId: null })).toEqual({ zoneId: null });
    expect(assignShopZoneSchema.safeParse({}).success).toBe(false);
  });
});

describe("shop summary: zone and distance", () => {
  function shop(slug: string, zone: { slug: string; name: string } | null) {
    return {
      id: slug, slug, name: slug, description: "", imageUrl: null, imageFit: "COVER", city: "Saint-Étienne", neighborhood: null, openingHours: { mon: { open: "08:00", close: "19:00" } },
      ordersPausedAt: null, services: [], zone,
    };
  }

  function service() {
    const geo = [
      { id: "placed", latitude: 45.44, longitude: 4.39, distance_meters: 1234.6 },
      { id: "unplaced", latitude: 45.5, longitude: 4.4, distance_meters: null },
    ];
    const client = {
      shop: { findMany: async () => [shop("placed", { slug: "saint-etienne", name: "Saint-Étienne" }), shop("unplaced", null)] },
      $queryRaw: async () => geo,
      product: { fields: { price: "price" }, groupBy: async () => [] },
      review: { groupBy: async () => [] },
    };
    const rules = { get: async () => ({ expressReadyMinutes: 15 }) } as unknown as PlatformRulesService;
    return new ShopsService({ client } as unknown as PrismaService, {} as never, rules, {} as never);
  }

  it("measures from the shop's own zone centre, and says nothing (null) without a zone", async () => {
    const [placed, unplaced] = await service().listActive();
    expect(placed).toMatchObject({ zone: { slug: "saint-etienne", name: "Saint-Étienne" }, distanceMeters: 1235 });
    expect(unplaced).toMatchObject({ zone: null, distanceMeters: null });
    for (const summary of [placed, unplaced]) expect(shopSummarySchema.parse(summary)).toEqual(summary);
  });
});
