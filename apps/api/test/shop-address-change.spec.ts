import type { GeocodedPoint, GeocodingService } from "../src/admin/geocoding.service.js";
import { AdminService } from "../src/admin/admin.service.js";
import type { MailerService } from "../src/auth/mailer.service.js";
import { planAddressUpdate } from "../src/merchant/address-change.js";
import { MerchantProfileService } from "../src/merchant/merchant-profile.service.js";
import type { ShopAccess } from "../src/merchant/shop-access.js";
import type { PrismaService } from "../src/prisma/prisma.service.js";

const CURRENT = { street: "17 rue de la Presse", postalCode: "42000", city: "Saint-Étienne" };

describe("planAddressUpdate", () => {
  it("keeps the address when nothing changed (spacing and case aside)", () => {
    expect(planAddressUpdate(CURRENT, { street: " 17  Rue de la presse ", postalCode: "42000", city: "saint-étienne" }, "ACTIVE")).toEqual({ kind: "keep" });
    expect(planAddressUpdate(CURRENT, undefined, "ACTIVE")).toEqual({ kind: "keep" });
  });

  it("applies a new street within the same postal code", () => {
    expect(planAddressUpdate(CURRENT, { street: "3 place Jean Jaurès", postalCode: "42000", city: "Saint-Étienne" }, "ACTIVE")).toEqual({
      kind: "apply",
      address: { street: "3 place Jean Jaurès", postalCode: "42000", city: "Saint-Étienne" },
    });
  });

  it("sends a move to another postal code for review", () => {
    expect(planAddressUpdate(CURRENT, { street: "2 rue de Rennes", postalCode: "35170", city: "Bruz" }, "ACTIVE").kind).toBe("review");
    expect(planAddressUpdate(CURRENT, { street: "2 rue de Rennes", postalCode: "35170", city: "Bruz" }, "SUSPENDED").kind).toBe("review");
  });

  it("applies any change directly while the shop isn't approved yet", () => {
    expect(planAddressUpdate(CURRENT, { street: "2 rue de Rennes", postalCode: "35170", city: "Bruz" }, "PENDING").kind).toBe("apply");
  });

  it("keeps the current street when none is sent", () => {
    expect(planAddressUpdate(CURRENT, { postalCode: "42000", city: "Saint-Etienne" }, "ACTIVE")).toEqual({
      kind: "apply",
      address: { street: CURRENT.street, postalCode: "42000", city: "Saint-Etienne" },
    });
  });
});

/** A Prisma stand-in recording writes: `$executeRaw` calls are the location updates; every point falls in the "z-se" zone (`$queryRaw`). */
function fakeDb(shop: { status: "PENDING" | "ACTIVE" | "SUSPENDED" }) {
  const state = {
    shop: { id: "shop-1", ...CURRENT, ...shop, openingHours: {}, name: "NDIAYE", slug: "ndiaye", description: "", neighborhood: "Bellevue", phone: null, imageUrl: null, galleryImageUrls: [], services: [], zoneId: null as string | null },
    locations: [] as Array<{ longitude: unknown; latitude: unknown }>,
    requests: [] as Array<Record<string, unknown>>,
  };
  const client = {
    shop: {
      findUnique: async () => state.shop,
      findUniqueOrThrow: async () => state.shop,
      update: async ({ data }: { data: Record<string, unknown> }) => Object.assign(state.shop, data),
      // The automatic zone: only a shop that has none yet.
      updateMany: async ({ where, data }: { where: { zoneId: null }; data: { zoneId: string } }) => {
        if (where.zoneId !== null || state.shop.zoneId !== null) return { count: 0 };
        state.shop.zoneId = data.zoneId;
        return { count: 1 };
      },
    },
    user: { findUniqueOrThrow: async () => ({ firstName: "Awa" }) },
    shopAddressChangeRequest: {
      findFirst: async () => state.requests.find((request) => request.status === "PENDING") ?? null,
      updateMany: async ({ where, data }: { where: { status: string; id?: string }; data: Record<string, unknown> }) => {
        const rows = state.requests.filter((request) => request.status === where.status && (!where.id || request.id === where.id));
        rows.forEach((row) => Object.assign(row, data));
        return { count: rows.length };
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = { status: "PENDING", createdAt: new Date("2026-12-24T09:00:00Z"), ...data };
        state.requests.push(row);
        return row;
      },
    },
    $executeRaw: async (_strings: TemplateStringsArray, longitude: unknown, latitude: unknown) => {
      state.locations.push({ longitude, latitude });
      return 1;
    },
    $queryRaw: async () => [{ id: "z-se", slug: "saint-etienne", name: "Saint-Étienne" }],
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>) => fn(client),
  };
  return { prisma: { client } as unknown as PrismaService, state };
}

function geocoder(point: GeocodedPoint | null): GeocodingService {
  return { geocode: async () => point } as unknown as GeocodingService;
}

const ACCESS = { shopId: "shop-1", userId: "user-1", role: "OWNER" } as unknown as ShopAccess;
const POINT: GeocodedPoint = { latitude: 45.43, longitude: 4.39, score: 0.9, label: "3 Place Jean Jaurès 42000 Saint-Étienne" };

describe("MerchantProfileService.update — address", () => {
  it("same postal code: applies the address and moves the map position", async () => {
    const { prisma, state } = fakeDb({ status: "ACTIVE" });
    const result = await new MerchantProfileService(prisma, geocoder(POINT)).update(ACCESS, {
      address: { street: "3 place Jean Jaurès", postalCode: "42000", city: "Saint-Étienne" },
    });
    expect(result.addressUpdate).toBe("located");
    expect(result.address.street).toBe("3 place Jean Jaurès");
    expect(state.locations).toEqual([{ longitude: 4.39, latitude: 45.43 }]);
    expect(state.shop.zoneId).toBe("z-se");
    expect(state.requests).toHaveLength(0);
  });

  it("same postal code, address not found: saves it, keeps the former position, still saves the rest", async () => {
    const { prisma, state } = fakeDb({ status: "ACTIVE" });
    const result = await new MerchantProfileService(prisma, geocoder(null)).update(ACCESS, {
      storeName: "NDIAYE Market",
      address: { street: "Lieu-dit inconnu", postalCode: "42000", city: "Saint-Étienne" },
    });
    expect(result.addressUpdate).toBe("not-located");
    expect(result.address.street).toBe("Lieu-dit inconnu");
    expect(result.storeName).toBe("NDIAYE Market");
    expect(state.locations).toHaveLength(0);
  });

  it("other postal code: keeps the current address and files one request for the team", async () => {
    const { prisma, state } = fakeDb({ status: "ACTIVE" });
    const service = new MerchantProfileService(prisma, geocoder(POINT));
    await service.update(ACCESS, { address: { street: "1 rue de Rennes", postalCode: "35170", city: "Bruz" } });
    const result = await service.update(ACCESS, { address: { street: "2 rue de Rennes", postalCode: "35170", city: "Bruz" } });

    expect(result.addressUpdate).toBe("pending-review");
    expect(result.address).toMatchObject({ street: CURRENT.street, postalCode: "42000" });
    expect(result.pendingAddressChange).toMatchObject({ street: "2 rue de Rennes", postalCode: "35170", city: "Bruz" });
    expect(state.locations).toHaveLength(0);
    // The newer request replaced the first one.
    expect(state.requests.map((request) => request.status)).toEqual(["CANCELLED", "PENDING"]);
    expect(state.requests[1]).toMatchObject({ requestedById: "user-1" });
  });

  it("unchanged address: placed again on the map (fixes a drifted position), no request", async () => {
    const { prisma, state } = fakeDb({ status: "ACTIVE" });
    const result = await new MerchantProfileService(prisma, geocoder(POINT)).update(ACCESS, { address: CURRENT });
    expect(result.addressUpdate).toBe("unchanged");
    expect(state.locations).toEqual([{ longitude: 4.39, latitude: 45.43 }]);
    expect(state.requests).toHaveLength(0);
  });

  it("unchanged address that can't be placed: position kept", async () => {
    const { prisma, state } = fakeDb({ status: "ACTIVE" });
    const result = await new MerchantProfileService(prisma, geocoder(null)).update(ACCESS, { address: CURRENT });
    expect(result.addressUpdate).toBe("unchanged");
    expect(state.locations).toHaveLength(0);
  });

  it("no address sent: no geocoding", async () => {
    const { prisma, state } = fakeDb({ status: "ACTIVE" });
    await new MerchantProfileService(prisma, geocoder(POINT)).update(ACCESS, { storeName: "NDIAYE" });
    expect(state.locations).toHaveLength(0);
  });
});

describe("AdminService — address change review", () => {
  function setup(point: GeocodedPoint | null) {
    const { prisma, state } = fakeDb({ status: "ACTIVE" });
    state.requests.push({ id: "req-1", shopId: "shop-1", street: "2 rue de Rennes", postalCode: "35170", city: "Bruz", status: "PENDING", createdAt: new Date() });
    const client = (prisma as unknown as { client: Record<string, Record<string, unknown>> }).client;
    client.shopAddressChangeRequest.findUnique = async ({ where }: { where: { id: string } }) => {
      const row = state.requests.find((request) => request.id === where.id);
      return row
        ? {
            reviewedAt: null,
            rejectionReason: null,
            ...row,
            shop: { ...state.shop, application: null },
            requestedBy: { firstName: "Awa", lastName: "Ndiaye", email: "awa@example.fr" },
          }
        : null;
    };
    const emails: string[] = [];
    const mailer = {
      sendAddressChangeApprovedEmail: async (to: string) => void emails.push(`approved:${to}`),
      sendAddressChangeRejectedEmail: async (to: string, _name: string, _shop: string, _address: string, reason: string) => void emails.push(`rejected:${to}:${reason}`),
    } as unknown as MailerService;
    const service = new AdminService(prisma, geocoder(point), mailer, {} as never, {} as never, {} as never);
    return { service, state, emails };
  }

  it("approval moves the shop: new address, new position, area tag cleared, merchant e-mailed", async () => {
    const { service, state, emails } = setup(POINT);
    const result = await service.approveAddressChange("admin-1", "req-1", {});
    expect(result.status).toBe("APPROVED");
    expect(state.shop).toMatchObject({ street: "2 rue de Rennes", postalCode: "35170", city: "Bruz", neighborhood: null });
    expect(state.locations).toEqual([{ longitude: 4.39, latitude: 45.43 }]);
    expect(emails).toEqual(["approved:awa@example.fr"]);
  });

  it("approval with an address the register can't place asks for coordinates, then accepts them", async () => {
    const { service, state } = setup(null);
    await expect(service.approveAddressChange("admin-1", "req-1", {})).rejects.toMatchObject({ response: { code: "GEOCODING_FAILED" } });
    expect(state.shop.postalCode).toBe("42000");

    await service.approveAddressChange("admin-1", "req-1", { latitude: 48.0266, longitude: -1.7581 });
    expect(state.locations).toEqual([{ longitude: -1.7581, latitude: 48.0266 }]);
    expect(state.shop.city).toBe("Bruz");
  });

  it("rejection keeps the current address and e-mails the reason; a second review is refused", async () => {
    const { service, state, emails } = setup(POINT);
    const result = await service.rejectAddressChange("admin-1", "req-1", "Adresse hors de la zone desservie.");
    expect(result).toMatchObject({ status: "REJECTED", rejectionReason: "Adresse hors de la zone desservie." });
    expect(state.shop.postalCode).toBe("42000");
    expect(emails).toEqual(["rejected:awa@example.fr:Adresse hors de la zone desservie."]);
    await expect(service.approveAddressChange("admin-1", "req-1", {})).rejects.toMatchObject({ response: { code: "ADDRESS_CHANGE_ALREADY_REVIEWED" } });
  });
});
