import { homePromoContentSchema, homePromosQuerySchema, homePromoTargetingSchema, HOME_PROMO_MAX_TILES, HOME_PROMO_TEMPLATE_DEFINITIONS } from "@42markets/contracts";

import { HomePromosService } from "../src/home-promos/home-promos.service.js";
import {
  isDeliveredTo,
  productCard,
  productOption,
  type PromoTargetRow,
  rowTargeting,
  selectPromosFor,
  targetUnavailableReason,
  toPublicPromo,
  toTargetInfo,
} from "../src/home-promos/promo-targets.js";
import type { PrismaService } from "../src/prisma/prisma.service.js";
import type { ZonesService } from "../src/zones/zones.service.js";

const NOW = new Date("2030-06-01T12:00:00Z");
const DAY = 86_400_000;
const RENNES = { id: "zone-rennes", name: "Rennes", isActive: true };
const PARIS = { id: "zone-paris", name: "Paris", isActive: true };

const shop = (over: Record<string, unknown> = {}) => ({
  id: "shop-1",
  name: "Épicerie du coin",
  slug: "epicerie-du-coin",
  city: "Rennes",
  imageUrl: "/media/public/shops/coin.jpg",
  status: "ACTIVE",
  openedAt: new Date("2030-01-01T00:00:00Z"),
  zone: { id: RENNES.id, name: RENNES.name },
  ...over,
});

const product = (over: Record<string, unknown> = {}) => ({
  id: "product-1",
  shopId: "shop-1",
  name: "Mangue",
  slug: "mangue",
  packagingLabel: "la pièce",
  imageUrl: "/media/public/products/mangue.jpg",
  price: 2,
  compareAtPrice: 3,
  promoStartsAt: null,
  promoEndsAt: null,
  stockQuantity: 5,
  isActive: true,
  shop: shop(),
  ...over,
});

/** A stored block with its parsed content, as the service hands it to `selectPromosFor`. */
type TestRow = PromoTargetRow & { parsed: { href: string } };

/** A stored block; the defaults are a published free link shown to everyone. */
const row = (over: Record<string, unknown> = {}): TestRow =>
  ({
    id: "promo-1",
    template: "CUSTOM",
    status: "PUBLISHED",
    isActive: true,
    position: 0,
    startsAt: null,
    endsAt: null,
    content: { ...HOME_PROMO_TEMPLATE_DEFINITIONS.CUSTOM.defaults, title: "Fête des mangues" },
    parsed: { href: "/main/home" },
    createdAt: NOW,
    updatedAt: NOW,
    kind: "LINK",
    shopId: null,
    productId: null,
    scope: "NATIONAL",
    zones: [],
    shop: null,
    product: null,
    ...over,
  }) as unknown as TestRow;

const shopBlock = (over: Record<string, unknown> = {}) => row({ kind: "SHOP", shopId: "shop-1", shop: shop(), scope: "LOCAL", ...over });
const productBlock = (productOver: Record<string, unknown> = {}, over: Record<string, unknown> = {}) =>
  row({ kind: "PRODUCT", productId: "product-1", product: product(productOver), scope: "LOCAL", ...over });

describe("who a home block is delivered to", () => {
  it("NATIONAL shows everywhere, even without a position", () => {
    expect(isDeliveredTo(row(), null)).toBe(true);
    expect(isDeliveredTo(row(), PARIS.id)).toBe(true);
  });

  it("LOCAL follows the target shop's zone: the shop for a shop block, the product's shop for a product block", () => {
    expect(isDeliveredTo(shopBlock(), RENNES.id)).toBe(true);
    expect(isDeliveredTo(shopBlock(), PARIS.id)).toBe(false);
    expect(isDeliveredTo(shopBlock(), null)).toBe(false);
    expect(isDeliveredTo(productBlock(), RENNES.id)).toBe(true);
    expect(isDeliveredTo(productBlock(), PARIS.id)).toBe(false);
  });

  it("LOCAL on a shop that has no zone shows to nobody", () => {
    expect(isDeliveredTo(shopBlock({ shop: shop({ zone: null }) }), RENNES.id)).toBe(false);
    expect(isDeliveredTo(shopBlock({ shop: shop({ zone: null }) }), null)).toBe(false);
  });

  it("ZONES shows to visitors of a chosen zone only, wherever the target shop is", () => {
    const block = shopBlock({ scope: "ZONES", zones: [{ zone: PARIS }] });
    expect(isDeliveredTo(block, PARIS.id)).toBe(true);
    expect(isDeliveredTo(block, RENNES.id)).toBe(false);
    expect(isDeliveredTo(block, null)).toBe(false);
    expect(isDeliveredTo(row({ scope: "ZONES", zones: [{ zone: RENNES }, { zone: PARIS }] }), PARIS.id)).toBe(true);
  });
});

describe("why a block's target is unavailable", () => {
  it("a free link is never unavailable", () => {
    expect(targetUnavailableReason(row(), NOW)).toBeNull();
  });

  it("a shop block follows the listing rule: ACTIVE and opened", () => {
    expect(targetUnavailableReason(shopBlock(), NOW)).toBeNull();
    expect(targetUnavailableReason(shopBlock({ shop: shop({ status: "SUSPENDED" }) }), NOW)).toBe("SHOP_NOT_LISTED");
    expect(targetUnavailableReason(shopBlock({ shop: shop({ openedAt: null }) }), NOW)).toBe("SHOP_NOT_LISTED");
  });

  it.each([
    ["a running promotion in stock", {}, null],
    ["an inactive product", { isActive: false }, "PRODUCT_INACTIVE"],
    ["a running promotion with no stock left", { stockQuantity: 0 }, "OUT_OF_STOCK"],
    ["no crossed-out price", { compareAtPrice: null }, "NO_PROMO"],
    ["a crossed-out price not above the price", { compareAtPrice: 2 }, "NO_PROMO"],
    ["a promotion that ended", { promoEndsAt: new Date(NOW.getTime() - DAY) }, "PROMO_ENDED"],
    ["a promotion ending right now (end excluded)", { promoEndsAt: NOW }, "PROMO_ENDED"],
    ["a promotion that starts later", { promoStartsAt: new Date(NOW.getTime() + DAY) }, "PROMO_NOT_STARTED"],
    ["a promotion starting right now (start included)", { promoStartsAt: NOW }, null],
  ])("a product block with %s", (_label, over, expected) => {
    expect(targetUnavailableReason(productBlock(over), NOW)).toBe(expected);
  });

  it("an unlisted shop hides its products too", () => {
    expect(targetUnavailableReason(productBlock({ shop: shop({ status: "PENDING" }) }), NOW)).toBe("SHOP_NOT_LISTED");
  });
});

describe("the blocks a visitor gets", () => {
  const rennesShop = shopBlock({ id: "rennes-shop" });
  const rennesProduct = productBlock({}, { id: "rennes-product" });
  const parisShop = shopBlock({ id: "paris-shop", shop: shop({ id: "shop-2", slug: "paris", zone: { id: PARIS.id, name: PARIS.name } }) });
  const link = row({ id: "campaign" });
  const parisCampaign = row({ id: "paris-campaign", scope: "ZONES", zones: [{ zone: PARIS }] });
  const noPromo = productBlock({ compareAtPrice: null }, { id: "no-promo" });
  const outOfStock = productBlock({ stockQuantity: 0 }, { id: "out-of-stock" });
  const closed = shopBlock({ id: "closed", shop: shop({ status: "SUSPENDED" }) });
  const all = [rennesShop, link, parisShop, rennesProduct, parisCampaign, noPromo, outOfStock, closed];
  const ids = (zoneId: string | null) => selectPromosFor(all, { zoneId }, NOW).map((promo) => promo.id);

  it("keeps the national campaigns and the local blocks of the visitor's zone, campaigns first", () => {
    // Both Rennes blocks are about the same shop: only one of them is kept.
    const [first, ...rest] = ids(RENNES.id);
    expect(first).toBe("campaign");
    expect(rest).toHaveLength(1);
    expect(["rennes-shop", "rennes-product"]).toContain(rest[0]);
    expect(ids(PARIS.id)).toEqual(["campaign", "paris-campaign", "paris-shop"]);
  });

  it("gives a visitor with no position, or outside every zone, the national blocks only", () => {
    expect(ids(null)).toEqual(["campaign"]);
  });

  it("never shows a product without a displayable promotion, nor a closed shop", () => {
    for (const zoneId of [RENNES.id, PARIS.id, null]) {
      expect(ids(zoneId)).not.toEqual(expect.arrayContaining(["no-promo"]));
      expect(ids(zoneId)).not.toEqual(expect.arrayContaining(["out-of-stock"]));
      expect(ids(zoneId)).not.toEqual(expect.arrayContaining(["closed"]));
    }
  });
});

describe("rotation, per-shop cap and size of the rail", () => {
  /** A shop block for its own shop, delivered to Rennes. */
  const blockOf = (index: number) => shopBlock({ id: `block-${index}`, shop: shop({ id: `shop-${index}`, slug: `shop-${index}` }) });
  const blocks = Array.from({ length: 25 }, (_, index) => blockOf(index));
  const order = (rows: TestRow[], zoneId: string | null, at = NOW) => selectPromosFor(rows, { zoneId }, at).map((promo) => promo.id);

  it("shows at most 10 blocks", () => {
    expect(order(blocks, RENNES.id)).toHaveLength(HOME_PROMO_MAX_TILES);
    expect(HOME_PROMO_MAX_TILES).toBe(10);
  });

  it("shows at most one block per shop, whether a shop block or a product block, among any number", () => {
    const sameShop = [
      shopBlock({ id: "a" }),
      productBlock({}, { id: "b" }),
      productBlock({ id: "product-2", slug: "ananas" }, { id: "c", productId: "product-2" }),
      ...blocks.slice(10, 13),
    ];
    const shown = selectPromosFor(sameShop, { zoneId: RENNES.id }, NOW);
    const shops = shown.map((promo) => (promo.product?.shop ?? promo.shop)?.id);
    expect(new Set(shops).size).toBe(shops.length);
    expect(shown).toHaveLength(4);
  });

  it("a shop's unavailable block doesn't use up its turn", () => {
    const shown = order([shopBlock({ id: "closed-one", shop: shop({ status: "SUSPENDED" }) }), productBlock({}, { id: "open-one" })], RENNES.id);
    expect(shown).toEqual(["open-one"]);
  });

  it("campaigns come first in the admin's order, and don't count toward the per-shop cap", () => {
    const campaigns = [row({ id: "c1" }), row({ id: "c2" }), row({ id: "c3" })];
    const shown = order([blocks[0]!, campaigns[0]!, blocks[1]!, campaigns[1]!, campaigns[2]!, ...blocks.slice(2, 4)], RENNES.id);
    expect(shown.slice(0, 3)).toEqual(["c1", "c2", "c3"]);
    expect(shown).toHaveLength(7);
    // Campaigns leave less room for the others, and a crowd of them is cut in their own order.
    const crowd = Array.from({ length: 12 }, (_, index) => row({ id: `c${index}` }));
    expect(order([...blocks, ...crowd], RENNES.id)).toEqual(crowd.slice(0, 10).map((promo) => promo.id));
    expect(order([...blocks, ...crowd.slice(0, 4)], RENNES.id).slice(0, 4)).toEqual(["c0", "c1", "c2", "c3"]);
  });

  it("everyone in a zone gets the same order all day, and it changes from one day to the next", () => {
    const morning = order(blocks, RENNES.id, new Date("2030-06-01T05:00:00Z"));
    // 21:59 UTC is still June 1st in Paris (summer time), 22:00 UTC is June 2nd.
    expect(order(blocks, RENNES.id, new Date("2030-06-01T21:59:00Z"))).toEqual(morning);
    expect(order(blocks, RENNES.id, new Date("2030-06-02T05:00:00Z"))).not.toEqual(morning);
    expect(order(blocks, RENNES.id, new Date("2030-06-01T22:00:00Z"))).toEqual(order(blocks, RENNES.id, new Date("2030-06-02T05:00:00Z")));
  });

  it("the order depends on the zone too", () => {
    const national = [...blocks.map((promo) => ({ ...promo, scope: "NATIONAL" }) as unknown as TestRow)];
    expect(order(national, RENNES.id)).not.toEqual(order(national, PARIS.id));
    expect(order(national, null)).toEqual(order(national, null));
  });

  it("gives every shop its turn over the days", () => {
    const firsts = new Set(Array.from({ length: 30 }, (_, day) => order(blocks, RENNES.id, new Date(Date.UTC(2030, 5, 1 + day, 10)))[0]));
    expect(firsts.size).toBeGreaterThan(10);
  });

  it("hides a campaign without a valid link, whatever its button says", () => {
    const content = HOME_PROMO_TEMPLATE_DEFINITIONS.CUSTOM.defaults;
    const rows = [
      row({ id: "empty", parsed: { href: "" } }),
      row({ id: "script", parsed: { href: "javascript:alert(1)" } }),
      row({ id: "protocol-relative", parsed: { href: "//evil.example" } }),
      row({ id: "no-button", parsed: { href: "/main/bons-plans" }, content: { ...content, ctaEnabled: false } }),
      row({ id: "external", parsed: { href: "https://exemple.fr/offre" } }),
    ];
    expect(order(rows, null)).toEqual(["no-button", "external"]);
  });
});

describe("what the public rail carries", () => {
  const content = { ...HOME_PROMO_TEMPLATE_DEFINITIONS.CUSTOM.defaults, title: "Fête des mangues", href: "/main/home" };

  it("a product block: its own page, and the product's real prices — never the typed ones", () => {
    const promo = toPublicPromo(productBlock(), { ...content, highlight: "-90 %" }, NOW);
    expect(promo).toMatchObject({
      kind: "PRODUCT",
      id: "promo-1",
      content: { href: "/main/epiceries/epicerie-du-coin/produits/mangue" },
      product: { name: "Mangue", imageUrl: "/media/public/products/mangue.jpg", price: 2, compareAtPrice: 3, discountPercent: 33, shopName: "Épicerie du coin", shopSlug: "epicerie-du-coin" },
    });
  });

  it("a shop block: the shop's page and card", () => {
    expect(toPublicPromo(shopBlock(), content, NOW)).toMatchObject({
      kind: "SHOP",
      content: { href: "/main/epiceries/epicerie-du-coin" },
      shop: { name: "Épicerie du coin", slug: "epicerie-du-coin", imageUrl: "/media/public/shops/coin.jpg", city: "Rennes" },
    });
  });

  it("a free link: the typed link, no target", () => {
    const promo = toPublicPromo(row(), { ...content, href: "https://exemple.fr/offre" }, NOW);
    expect(promo).toEqual({ id: "promo-1", template: "CUSTOM", kind: "LINK", content: { ...content, href: "https://exemple.fr/offre" } });
  });

  it("the card shows the crossed-out price only while the promotion runs", () => {
    const ended = product({ promoEndsAt: new Date(NOW.getTime() - DAY) });
    expect(productCard(ended as never, NOW)).toMatchObject({ price: 3, compareAtPrice: null, discountPercent: null });
  });
});

describe("what the admin sees of a block's target", () => {
  it("the stored promotion (running or not), the zone to follow and the reason it is hidden", () => {
    const ended = productBlock({ promoStartsAt: new Date("2030-05-01T00:00:00Z"), promoEndsAt: new Date("2030-05-31T00:00:00Z") });
    const info = toTargetInfo(ended, NOW);
    expect(info).toMatchObject({
      href: "/main/epiceries/epicerie-du-coin/produits/mangue",
      available: false,
      unavailableReason: "PROMO_ENDED",
      shop: { id: "shop-1", zone: { id: RENNES.id, name: "Rennes" } },
      product: { id: "product-1", price: 3, compareAtPrice: null, promotion: { price: 2, compareAtPrice: 3, discountPercent: 33, startsAtIso: "2030-05-01T00:00:00.000Z", endsAtIso: "2030-05-31T00:00:00.000Z" } },
    });
    expect(toTargetInfo(row(), NOW)).toBeNull();
  });

  it("a product without any promotion has none to show", () => {
    expect(productOption(product({ compareAtPrice: null }) as never, NOW)).toMatchObject({ promotion: null, unavailableReason: "NO_PROMO" });
  });

  it("rebuilds a stored block's targeting (what a copy is validated against)", () => {
    expect(rowTargeting(productBlock())).toEqual({ target: { kind: "PRODUCT", productId: "product-1" }, delivery: { scope: "LOCAL" } });
    expect(rowTargeting(row({ scope: "ZONES", zones: [{ zone: PARIS }, { zone: RENNES }] }))).toEqual({
      target: { kind: "LINK" },
      delivery: { scope: "ZONES", zoneIds: [PARIS.id, RENNES.id] },
    });
  });
});

describe("home promo contracts", () => {
  it("accepts every target with a valid diffusion", () => {
    for (const target of [{ kind: "SHOP", shopId: "s" }, { kind: "PRODUCT", productId: "p" }, { kind: "LINK" }]) {
      expect(homePromoTargetingSchema.safeParse({ target, delivery: { scope: "NATIONAL" } }).success).toBe(true);
      expect(homePromoTargetingSchema.safeParse({ target, delivery: { scope: "ZONES", zoneIds: ["z"] } }).success).toBe(true);
    }
    expect(homePromoTargetingSchema.safeParse({ target: { kind: "SHOP", shopId: "s" }, delivery: { scope: "LOCAL" } }).success).toBe(true);
    expect(homePromoTargetingSchema.safeParse({ target: { kind: "PRODUCT", productId: "p" }, delivery: { scope: "LOCAL" } }).success).toBe(true);
  });

  it("refuses LOCAL for a free link, ZONES without a zone, and a target missing its id", () => {
    expect(homePromoTargetingSchema.safeParse({ target: { kind: "LINK" }, delivery: { scope: "LOCAL" } }).success).toBe(false);
    expect(homePromoTargetingSchema.safeParse({ target: { kind: "LINK" }, delivery: { scope: "ZONES", zoneIds: [] } }).success).toBe(false);
    expect(homePromoTargetingSchema.safeParse({ target: { kind: "SHOP" }, delivery: { scope: "NATIONAL" } }).success).toBe(false);
    expect(homePromoTargetingSchema.safeParse({ target: { kind: "PRODUCT", productId: "" }, delivery: { scope: "NATIONAL" } }).success).toBe(false);
    expect(homePromoTargetingSchema.safeParse({ target: { kind: "SHOP", shopId: "s" }, delivery: { scope: "EVERYWHERE" } }).success).toBe(false);
  });

  it("the public query takes both coordinates or none, inside the geo bounds", () => {
    expect(homePromosQuerySchema.parse({})).toEqual({});
    expect(homePromosQuerySchema.parse({ lat: "48.11", lng: "-1.68" })).toEqual({ lat: 48.11, lng: -1.68 });
    expect(homePromosQuerySchema.safeParse({ lat: "48.11" }).success).toBe(false);
    expect(homePromosQuerySchema.safeParse({ lng: "2.35" }).success).toBe(false);
    expect(homePromosQuerySchema.safeParse({ lat: "10", lng: "2.35" }).success).toBe(false);
    expect(homePromosQuerySchema.safeParse({ lat: "48.11", lng: "40" }).success).toBe(false);
    expect(homePromosQuerySchema.safeParse({ lat: "abc", lng: "2.35" }).success).toBe(false);
  });

  it("content saved with the old `target` still parses — the key is ignored", () => {
    const legacy = { ...HOME_PROMO_TEMPLATE_DEFINITIONS.CUSTOM.defaults, target: { type: "SHOP", shopId: "shop-1" } };
    const parsed = homePromoContentSchema.parse(legacy);
    expect(parsed).not.toHaveProperty("target");
    expect(parsed.href).toBe(legacy.href);
  });
});

/** A fake database holding one stored block, to check what the service reads and writes. */
function fakeService(options: { promos?: PromoTargetRow[]; shops?: Array<{ id: string; slug: string }>; zones?: Array<{ id: string; isActive: boolean }>; visitorZone?: string | null } = {}) {
  const promos = options.promos ?? [];
  const writes: Array<{ data: Record<string, unknown> }> = [];
  const zoneLookups: Array<[number, number]> = [];
  const client = {
    homePromo: {
      findMany: async () => promos,
      findUnique: async ({ where }: { where: { id: string } }) => promos.find((promo) => promo.id === where.id) ?? null,
      update: async (args: { data: Record<string, unknown> }) => {
        writes.push(args);
        // The nested zone write isn't a column of the returned row.
        return { ...promos[0]!, ...Object.fromEntries(Object.entries(args.data).filter(([key]) => key !== "zones")) };
      },
    },
    homePromoSettings: { upsert: async () => ({ enabled: true, title: "Promos", seeAllLabel: "Voir tout", seeAllHref: "/main/bons-plans", autoScroll: false, speedPxPerSecond: 30, pauseOnHover: true }) },
    shop: { findUnique: async ({ where }: { where: { id: string } }) => options.shops?.find((candidate) => candidate.id === where.id) ?? null },
    product: { findUnique: async () => null },
    zone: { findMany: async ({ where }: { where: { id: { in: string[] } } }) => (options.zones ?? []).filter((zone) => where.id.in.includes(zone.id)) },
  };
  const zones = {
    findZoneForPoint: async (latitude: number, longitude: number) => {
      zoneLookups.push([latitude, longitude]);
      return options.visitorZone ? { id: options.visitorZone, slug: options.visitorZone, name: options.visitorZone } : null;
    },
  };
  return { service: new HomePromosService({ client } as unknown as PrismaService, zones as unknown as ZonesService), writes, zoneLookups };
}

describe("HomePromosService (public read)", () => {
  // Two shops: a shop shows at most one block.
  const otherShop = shop({ id: "shop-3", slug: "autre-epicerie" });
  const promos = [
    row({ id: "campaign" }),
    shopBlock({ id: "rennes-shop" }),
    productBlock({ shop: otherShop }, { id: "rennes-product" }),
    productBlock({ shop: otherShop, compareAtPrice: null }, { id: "no-promo" }),
  ];
  const idsFor = async (visitor: { lat?: number; lng?: number }, visitorZone: string | null) =>
    (await fakeService({ promos, visitorZone }).service.publicView(visitor)).promos.map((promo) => promo.id);

  it("looks the visitor's zone up from their position, and delivers accordingly", async () => {
    const rennes = await idsFor({ lat: 48.11, lng: -1.68 }, RENNES.id);
    expect(rennes[0]).toBe("campaign");
    expect(rennes.slice(1).sort()).toEqual(["rennes-product", "rennes-shop"]);
    expect(await idsFor({ lat: 48.85, lng: 2.35 }, PARIS.id)).toEqual(["campaign"]);
    expect(await idsFor({ lat: 43.3, lng: 5.4 }, null)).toEqual(["campaign"]);
  });

  it("does not look a zone up without a position: national blocks only", async () => {
    const { service, zoneLookups } = fakeService({ promos, visitorZone: RENNES.id });
    expect((await service.publicView()).promos.map((promo) => promo.id)).toEqual(["campaign"]);
    expect(zoneLookups).toHaveLength(0);
  });
});

describe("HomePromosService (admin writes)", () => {
  const stored = row({ id: "promo-1" });
  const update = (input: Parameters<HomePromosService["update"]>[1], options: Parameters<typeof fakeService>[0] = {}) => {
    const fake = fakeService({ promos: [stored], ...options });
    return { ...fake, result: fake.service.update("promo-1", input) };
  };

  it("refuses a target that doesn't exist, and writes nothing", async () => {
    const { result, writes } = update({ targeting: { target: { kind: "SHOP", shopId: "nope" }, delivery: { scope: "LOCAL" } } });
    await expect(result).rejects.toMatchObject({ response: { code: "TARGET_NOT_FOUND" } });
    const product = update({ targeting: { target: { kind: "PRODUCT", productId: "nope" }, delivery: { scope: "LOCAL" } } });
    await expect(product.result).rejects.toMatchObject({ response: { code: "TARGET_NOT_FOUND" } });
    expect(writes).toHaveLength(0);
  });

  it("a ZONES block needs existing zones, at least one of them active", async () => {
    const targeting = (zoneIds: string[]) => ({ targeting: { target: { kind: "LINK" as const }, delivery: { scope: "ZONES" as const, zoneIds } } });
    const zones = [{ id: "a", isActive: true }, { id: "b", isActive: false }];
    await expect(update(targeting(["a", "ghost"]), { zones }).result).rejects.toMatchObject({ response: { code: "ZONE_NOT_FOUND" } });
    await expect(update(targeting(["b"]), { zones }).result).rejects.toMatchObject({ response: { code: "NO_ACTIVE_ZONE" } });

    const ok = update(targeting(["a", "b", "a"]), { zones });
    await ok.result;
    expect(ok.writes[0]!.data).toMatchObject({ kind: "LINK", shopId: null, productId: null, scope: "ZONES", zones: { deleteMany: {}, create: [{ zoneId: "a" }, { zoneId: "b" }] } });
  });

  it("stores the shop block's columns and its page as the link, whatever link was typed", async () => {
    const { result, writes } = update(
      { content: { ...HOME_PROMO_TEMPLATE_DEFINITIONS.CUSTOM.defaults, title: "Chez Dupont", href: "/main/home" }, targeting: { target: { kind: "SHOP", shopId: "shop-1" }, delivery: { scope: "LOCAL" } } },
      { shops: [{ id: "shop-1", slug: "dupont" }] }
    );
    await result;
    expect(writes[0]!.data).toMatchObject({
      kind: "SHOP",
      shopId: "shop-1",
      productId: null,
      scope: "LOCAL",
      zones: { deleteMany: {}, create: [] },
      content: { title: "Chez Dupont", href: "/main/epiceries/dupont" },
    });
  });

  it("leaves targeting alone when only the status changes", async () => {
    const { result, writes } = update({ isActive: false });
    await result;
    expect(Object.keys(writes[0]!.data).sort()).toEqual(["endsAt", "isActive", "startsAt"]);
  });
});
