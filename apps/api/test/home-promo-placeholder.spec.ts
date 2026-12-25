import { HOME_PROMO_TEMPLATE_DEFINITIONS, hasPlaceholderPromoTitle } from "@42markets/contracts";

import { HomePromosService } from "../src/home-promos/home-promos.service.js";
import type { PrismaService } from "../src/prisma/prisma.service.js";
import type { ZonesService } from "../src/zones/zones.service.js";

/** One CUSTOM block as stored, still carrying the template's placeholder title. */
function fakeDb(row: { status: "DRAFT" | "PUBLISHED"; isActive: boolean }) {
  const stored = {
    id: "promo-1",
    template: "CUSTOM" as const,
    position: 0,
    startsAt: null,
    endsAt: null,
    content: HOME_PROMO_TEMPLATE_DEFINITIONS.CUSTOM.defaults,
    createdAt: new Date(),
    updatedAt: new Date(),
    kind: "LINK" as const,
    scope: "NATIONAL" as const,
    shopId: null,
    productId: null,
    zones: [],
    shop: null,
    product: null,
    ...row,
  };
  const updates: unknown[] = [];
  const client = {
    homePromo: {
      findUnique: async () => stored,
      findMany: async () => [stored],
      update: async ({ data }: { data: Record<string, unknown> }) => {
        updates.push(data);
        return { ...stored, ...data };
      },
    },
    homePromoSettings: {
      upsert: async () => ({ enabled: true, title: "Promos", seeAllLabel: "Voir tout", seeAllHref: "/main/bons-plans", autoScroll: false, speedPxPerSecond: 30 }),
    },
  };
  return { prisma: { client } as unknown as PrismaService, updates };
}

const zones = { findZoneForPoint: async () => null } as unknown as ZonesService;

describe("home promo placeholder title", () => {
  it("only the custom template's \"Votre titre\" counts as a placeholder", () => {
    expect(hasPlaceholderPromoTitle("CUSTOM", { title: " votre titre " })).toBe(true);
    expect(hasPlaceholderPromoTitle("CUSTOM", { title: "Fête des mangues" })).toBe(false);
    expect(hasPlaceholderPromoTitle("DEALS", { title: "Votre titre" })).toBe(false);
  });

  it("refuses to publish a block that still has the placeholder title", async () => {
    const { prisma, updates } = fakeDb({ status: "DRAFT", isActive: true });
    await expect(new HomePromosService(prisma, zones).update("promo-1", { status: "PUBLISHED" })).rejects.toMatchObject({ response: { code: "PLACEHOLDER_TITLE" } });
    expect(updates).toHaveLength(0);
  });

  it("still lets an admin switch off or unpublish such a block", async () => {
    const off = fakeDb({ status: "PUBLISHED", isActive: true });
    await new HomePromosService(off.prisma, zones).update("promo-1", { isActive: false });
    expect(off.updates).toHaveLength(1);

    const draft = fakeDb({ status: "PUBLISHED", isActive: true });
    await new HomePromosService(draft.prisma, zones).update("promo-1", { status: "DRAFT" });
    expect(draft.updates).toHaveLength(1);
  });

  it("publishes once the title is personalised", async () => {
    const { prisma, updates } = fakeDb({ status: "DRAFT", isActive: true });
    await new HomePromosService(prisma, zones).update("promo-1", {
      status: "PUBLISHED",
      content: { ...HOME_PROMO_TEMPLATE_DEFINITIONS.CUSTOM.defaults, title: "Fête des mangues" },
    });
    expect(updates).toHaveLength(1);
  });

  it("never shows on the home a block already published with the placeholder title", async () => {
    const { prisma } = fakeDb({ status: "PUBLISHED", isActive: true });
    const view = await new HomePromosService(prisma, zones).publicView();
    expect(view.promos).toHaveLength(0);
  });
});
