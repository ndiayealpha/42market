import { MAX_SHOPS_PER_PRODUCT_QUERY, productSearchQuerySchema, promotionFiguresQuerySchema, promotionFiguresSchema, promotionsByShopQuerySchema, promotionsByShopSchema } from "@42markets/contracts";

import { CatalogService } from "../src/catalog/catalog.service.js";
import type { PrismaService } from "../src/prisma/prisma.service.js";

/** One running promotion row as Prisma returns it (with the relations `toProductDto` reads). */
function promoRow(id: string, shop: { id: string; slug: string; name: string }) {
  return {
    id,
    slug: id,
    name: `Produit ${id}`,
    description: "",
    packagingLabel: "1 kg",
    price: 2,
    compareAtPrice: 3,
    promoStartsAt: null,
    promoEndsAt: null,
    expiresAt: null,
    imageUrl: null,
    galleryImageUrls: [],
    tag: null,
    origin: null,
    stockQuantity: 10,
    lowStockThreshold: 3,
    isActive: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    shopId: shop.id,
    category: { slug: "fruits", label: "Fruits" },
    shop: { slug: shop.slug, name: shop.name },
  };
}

const SHOP_A = { id: "a", slug: "abidjan-corner", name: "Abidjan Corner" };
const SHOP_B = { id: "b", slug: "bazar-oriental", name: "Bazar Oriental" };

/** Ranked rows as the SQL window query returns them (shop order, then rank), plus the products Prisma loads by id. */
function fakePrisma(ranked: Array<{ id: string; shop_slug: string; total: bigint; max_ratio: number }>, rows: ReturnType<typeof promoRow>[], figures = { promo_count: 0n, max_ratio: null as number | null }) {
  const calls = { raw: 0, findMany: [] as string[][] };
  const client = {
    $queryRaw: async (strings: TemplateStringsArray) => {
      calls.raw += 1;
      return strings.join("").includes("promo_count") ? [figures] : ranked;
    },
    product: {
      findMany: async ({ where }: { where: { id: { in: string[] } } }) => {
        calls.findMany.push(where.id.in);
        return rows.filter((row) => where.id.in.includes(row.id));
      },
    },
  };
  return { prisma: { client } as unknown as PrismaService, calls };
}

describe("CatalogService.listPromotionsByShop", () => {
  it("groups the ranked rows by shop in SQL order, with each shop's full count and best discount — 1 raw query + 1 product load", async () => {
    const rows = [promoRow("a1", SHOP_A), promoRow("a2", SHOP_A), promoRow("b1", SHOP_B)];
    const { prisma, calls } = fakePrisma(
      [
        { id: "a2", shop_slug: "abidjan-corner", total: 3n, max_ratio: 0.333 },
        { id: "a1", shop_slug: "abidjan-corner", total: 3n, max_ratio: 0.333 },
        { id: "b1", shop_slug: "bazar-oriental", total: 1n, max_ratio: 0.2349 },
      ],
      rows
    );
    const result = await new CatalogService(prisma).listPromotionsByShop(2);

    expect(promotionsByShopSchema.parse(result)).toEqual(result);
    expect(result.shops.map((shop) => [shop.shopSlug, shop.totalCount, shop.maxDiscountPercent, shop.products.map((product) => product.id)])).toEqual([
      ["abidjan-corner", 3, 33, ["a2", "a1"]],
      ["bazar-oriental", 1, 23, ["b1"]],
    ]);
    expect(result.shops[0].products[0]).toMatchObject({ price: 2, compareAtPrice: 3, storeSlug: "abidjan-corner" });
    expect(calls.raw).toBe(1);
    expect(calls.findMany).toEqual([["a2", "a1", "b1"]]);
  });

  it("returns no shop at all when nothing is on promotion, without loading products", async () => {
    const { prisma, calls } = fakePrisma([], []);
    expect(await new CatalogService(prisma).listPromotionsByShop(50)).toEqual({ shops: [] });
    expect(calls.findMany).toHaveLength(0);
  });

  it("bounds the per-shop size (1–100, 50 by default)", () => {
    expect(promotionsByShopQuerySchema.parse({}).perShop).toBe(50);
    expect(promotionsByShopQuerySchema.safeParse({ perShop: "500" }).success).toBe(false);
  });
});

describe("CatalogService.promotionFigures", () => {
  it("returns the SQL count and best discount as numbers", async () => {
    const { prisma, calls } = fakePrisma([], [], { promo_count: 12n, max_ratio: 0.2347 });
    expect(promotionFiguresSchema.parse(await new CatalogService(prisma).promotionFigures(["a", "b"]))).toEqual({ promoCount: 12, maxDiscountPercent: 23 });
    expect(calls.raw).toBe(1);
  });

  it("an empty shop list (nothing around the visitor) is 0/0 without a query", async () => {
    const { prisma, calls } = fakePrisma([], []);
    expect(await new CatalogService(prisma).promotionFigures([])).toEqual({ promoCount: 0, maxDiscountPercent: 0 });
    expect(calls.raw).toBe(0);
  });

  it("no promotion anywhere → 0/0", async () => {
    const { prisma } = fakePrisma([], [], { promo_count: 0n, max_ratio: null });
    expect(await new CatalogService(prisma).promotionFigures(undefined)).toEqual({ promoCount: 0, maxDiscountPercent: 0 });
  });
});

describe("shop slug lists on the wire", () => {
  it("refuses more shops than allowed instead of silently cutting them", () => {
    const slugs = (n: number) => Array.from({ length: n }, (_, i) => `s${i}`).join(",");
    expect(productSearchQuerySchema.safeParse({ shops: slugs(MAX_SHOPS_PER_PRODUCT_QUERY) }).success).toBe(true);
    expect(productSearchQuerySchema.safeParse({ shops: slugs(MAX_SHOPS_PER_PRODUCT_QUERY + 1) }).success).toBe(false);
    expect(promotionFiguresQuerySchema.parse({ shops: "a,,b" }).shops).toEqual(["a", "b"]);
    expect(promotionFiguresQuerySchema.parse({}).shops).toBeUndefined();
  });
});
