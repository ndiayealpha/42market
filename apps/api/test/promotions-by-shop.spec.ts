import {
  MAX_SHOPS_PER_PRODUCT_QUERY,
  productsQuerySchema,
  productSearchQuerySchema,
  promotionFiguresQuerySchema,
  promotionFiguresSchema,
  promotionsByShopQuerySchema,
  promotionsByShopSchema,
} from "@42markets/contracts";

import { CatalogService, pickBestPromos } from "../src/catalog/catalog.service.js";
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

describe("public promo lists share the displayable rule", () => {
  /** What reaches Prisma (and the raw SQL text) when a customer asks for promotions. */
  function spy() {
    const wheres: unknown[] = [];
    const sqls: string[] = [];
    const client = {
      shop: { findFirst: async () => ({ id: "a" }) },
      product: {
        fields: { price: "price", lowStockThreshold: "threshold" },
        findMany: async ({ where }: { where: unknown }) => (wheres.push(where), []),
        count: async () => 0,
      },
      $queryRaw: async (strings: TemplateStringsArray, ...values: unknown[]) => {
        sqls.push(strings.join("?") + values.filter((value) => typeof value === "object" && value && "sql" in value).map((value) => (value as { sql: string }).sql).join(" "));
        return [{ promo_count: 0n, max_ratio: null }];
      },
    };
    return { service: new CatalogService({ client } as unknown as PrismaService), wheres, sqls };
  }

  it("filter=promo on a shop's products and on the cross-shop search requires stock", async () => {
    const { service, wheres } = spy();
    await service.listShopProducts("abidjan-corner", productsQuerySchema.parse({ filter: "promo" }));
    await service.search(productSearchQuerySchema.parse({ filter: "promo" }));
    // findMany calls: the shop's page, its origin facet, then the search.
    const [shopWhere, searchWhere] = [wheres[0], wheres[2]] as Array<Record<string, unknown>>;
    expect(JSON.stringify(shopWhere)).toContain('"stockQuantity":{"gt":0}');
    expect(searchWhere).toMatchObject({ stockQuantity: { gt: 0 }, compareAtPrice: { not: null, gt: "price" } });
    // End excluded: a promotion ending now is over.
    expect(JSON.stringify(searchWhere)).toContain('"promoEndsAt":{"gt"');
    expect(JSON.stringify(searchWhere)).not.toContain('"promoEndsAt":{"gte"');
  });

  it("the by-shop list and the figures filter on stock and the exclusive end in SQL", async () => {
    const { service, sqls } = spy();
    await service.promotionFigures(undefined);
    await service.listPromotionsByShop(5);
    expect(sqls).toHaveLength(2);
    for (const sql of sqls) expect(sql).toMatch(/p\.stock_quantity > 0[\s\S]*p\.promo_ends_at > /);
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

describe("filter=promo with perShop (the home's promos près de chez vous)", () => {
  const candidate = (id: string, shopId: string, price: number, sales = 0, name = `Produit ${id}`) => ({ id, shopId, name, price, compareAtPrice: 10, sales });

  it("is only accepted with filter=promo, between 1 and 100", () => {
    expect(productSearchQuerySchema.safeParse({ filter: "promo", perShop: "2" }).success).toBe(true);
    expect(productSearchQuerySchema.safeParse({ perShop: "2" }).success).toBe(false);
    expect(productSearchQuerySchema.safeParse({ filter: "new", perShop: "2" }).success).toBe(false);
    expect(productSearchQuerySchema.safeParse({ filter: "promo", perShop: "0" }).success).toBe(false);
    expect(productSearchQuerySchema.safeParse({ filter: "promo", perShop: "101" }).success).toBe(false);
    expect(productSearchQuerySchema.parse({ filter: "promo" }).perShop).toBeUndefined();
  });

  it("ranks by discount, then sales, then name; at most perShop per shop; at most limit overall", () => {
    const candidates = [
      candidate("a1", "a", 8), // -20 %
      candidate("a2", "a", 5), // -50 %
      candidate("a3", "a", 7), // -30 %
      candidate("b1", "b", 6), // -40 %
      candidate("b2", "b", 9), // -10 %
      candidate("c1", "c", 5.5), // -45 %
    ];
    expect(pickBestPromos(candidates, 2, 10).map((product) => product.id)).toEqual(["a2", "c1", "b1", "a3", "b2"]);
    expect(pickBestPromos(candidates, 1, 10).map((product) => product.id)).toEqual(["a2", "c1", "b1"]);
    expect(pickBestPromos(candidates, 2, 3).map((product) => product.id)).toEqual(["a2", "c1", "b1"]);
    expect(pickBestPromos([candidate("x", "a", 5, 1, "Zèbre"), candidate("y", "b", 5, 9, "Abricot"), candidate("z", "c", 5, 1, "Abricot")], 2, 10).map((product) => product.id)).toEqual(["y", "z", "x"]);
    expect(pickBestPromos([], 2, 16)).toEqual([]);
  });

  /** The two queries `search` makes with perShop: the candidates (selected fields), then the kept products in full. */
  function searchPrisma(candidates: Array<ReturnType<typeof candidate>>, rows: ReturnType<typeof promoRow>[]) {
    type FindManyArgs = { where: Record<string, unknown> & { id?: { in: string[] } }; select?: unknown; take?: number; orderBy?: unknown };
    const calls: FindManyArgs[] = [];
    const client = {
      product: {
        fields: { price: "price" },
        findMany: async (args: FindManyArgs) => {
          calls.push(args);
          return args.select ? candidates.map(({ sales, ...rest }) => ({ ...rest, _count: { orderItems: sales } })) : rows.filter((row) => args.where.id?.in.includes(row.id));
        },
      },
    };
    return { service: new CatalogService({ client } as unknown as PrismaService), calls };
  }

  it("filters on the displayable rule, then loads in full only the products it keeps, in rank order", async () => {
    const { service, calls } = searchPrisma(
      [candidate("a1", "a", 8), candidate("a2", "a", 5), candidate("a3", "a", 7), candidate("b1", "b", 6)],
      [promoRow("a1", SHOP_A), promoRow("a2", SHOP_A), promoRow("a3", SHOP_A), promoRow("b1", SHOP_B)]
    );
    const products = await service.search(productSearchQuerySchema.parse({ filter: "promo", shops: "abidjan-corner,bazar-oriental", perShop: "2", limit: "16" }));
    expect(products.map((product) => product.id)).toEqual(["a2", "b1", "a3"]);
    expect(calls).toHaveLength(2);
    expect(calls[0]!.where).toMatchObject({ stockQuantity: { gt: 0 }, compareAtPrice: { not: null, gt: "price" } });
    expect(calls[0]!.take).toBeUndefined();
    expect(calls[1]!.where).toEqual({ id: { in: ["a2", "b1", "a3"] } });
  });

  it("the other callers keep one query, the usual sales order and the limit", async () => {
    const { service, calls } = searchPrisma([], []);
    await service.search(productSearchQuerySchema.parse({ filter: "promo", limit: "16" }));
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ take: 16, orderBy: [{ orderItems: { _count: "desc" } }, { name: "asc" }] });
  });
});
