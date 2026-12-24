import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { createTestShop, deleteTestShop, type FixtureProduct } from "./helpers/shop-fixture.js";

const SHOP = "e2e-catalog-shop";

/** Public shop catalog: the promo and low-stock filters page in SQL, so pages are full and totals match. */
describe("Catalog (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let products: FixtureProduct[];

  const list = (query: string) => request(app.getHttpServer()).get(`/api/v1/shops/${SHOP}/products?${query}`).expect(200);
  const slugsOf = (response: request.Response) => response.body.data.products.map((product: { slug: string }) => product.slug);

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = moduleFixture.get(PrismaService);
    await deleteTestShop(prisma, SHOP);
    ({ products } = await createTestShop(prisma, {
      slug: SHOP,
      products: [
        // Real promos.
        { slug: "promo-a", price: 1, compareAtPrice: 2, stockQuantity: 50 },
        { slug: "promo-b", price: 1, compareAtPrice: 3, stockQuantity: 50 },
        { slug: "promo-c", price: 2, compareAtPrice: 4, stockQuantity: 50 },
        // Not promos: crossed-out price not above the price, or outside its dates.
        { slug: "fake-equal", price: 2, compareAtPrice: 2, stockQuantity: 50 },
        { slug: "fake-lower", price: 3, compareAtPrice: 1, stockQuantity: 50 },
        { slug: "promo-ended", price: 1, compareAtPrice: 2, stockQuantity: 50 },
        // Low stock (at or under the threshold of 5), one sold out, one comfortable.
        { slug: "low-1", price: 1, stockQuantity: 1 },
        { slug: "low-2", price: 1, stockQuantity: 2 },
        { slug: "low-3", price: 1, stockQuantity: 5 },
        { slug: "sold-out", price: 1, stockQuantity: 0 },
      ],
    }));
    const ended = products.find((product) => product.slug === "promo-ended")!;
    await prisma.client.product.update({ where: { id: ended.id }, data: { promoEndsAt: new Date(Date.now() - 3_600_000) } });
  });

  afterAll(async () => {
    await deleteTestShop(prisma, SHOP);
    await app.close();
  });

  it("lists only running promotions, with full pages and a matching total", async () => {
    const first = await list("filter=promo&pageSize=2&page=1");
    expect(first.body.data.totalCount).toBe(3);
    expect(first.body.data.products).toHaveLength(2);
    const second = await list("filter=promo&pageSize=2&page=2");
    expect(second.body.data.products).toHaveLength(1);
    expect([...slugsOf(first), ...slugsOf(second)].sort()).toEqual(["promo-a", "promo-b", "promo-c"]);
  });

  it("pages the low-stock rail instead of repeating page 1", async () => {
    const first = await list("filter=low-stock&pageSize=2&page=1");
    expect(first.body.data).toMatchObject({ page: 1, totalCount: 3 });
    expect(slugsOf(first)).toEqual(["low-1", "low-2"]);
    const second = await list("filter=low-stock&pageSize=2&page=2");
    expect(second.body.data).toMatchObject({ page: 2, totalCount: 3 });
    expect(slugsOf(second)).toEqual(["low-3"]);
  });

  it("only returns running promotions from the cross-shop promo search", async () => {
    const found = await request(app.getHttpServer()).get(`/api/v1/products?filter=promo&ids=${products.map((product) => product.id).join(",")}`).expect(200);
    expect(slugsOf(found).sort()).toEqual(["promo-a", "promo-b", "promo-c"]);
  });
});

const FILTER_SHOP = "e2e-catalog-filters-shop";

/** The desktop store page's grid: search, stock, price, origin and sub-aisle filters, plus its origin facet and sub-aisle tree. */
describe("Catalog filters (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const list = (query: string) => request(app.getHttpServer()).get(`/api/v1/shops/${FILTER_SHOP}/products?${query}`).expect(200);
  const slugsOf = (response: request.Response) => (response.body.data.products as Array<{ slug: string }>).map((product) => product.slug).sort();

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = moduleFixture.get(PrismaService);
    await deleteTestShop(prisma, FILTER_SHOP);
    const { shopId, products } = await createTestShop(prisma, {
      slug: FILTER_SHOP,
      products: [
        { slug: "bissap", price: 2, stockQuantity: 10 },
        { slug: "gombo", price: 4, stockQuantity: 10 },
        { slug: "attieke", price: 7, stockQuantity: 0 },
        { slug: "vieux", price: 5, stockQuantity: 10 },
      ],
    });
    const idOf = (slug: string) => products.find((product) => product.slug === slug)!.id;
    const sheet = async (slug: string, subcategory: string) => {
      const id = `e2e-sheet-${slug}`;
      await prisma.client.catalogProduct.create({
        data: { id, reference: `E2E-${slug.toUpperCase()}`, name: slug, categorySlug: "fruits", subcategory, packagingLabel: "la pièce", searchText: slug, createdByShopId: shopId },
      });
      return id;
    };
    const hour = 3_600_000;
    // bissap: a promo on a short-dated product (anti-gaspi); gombo: a promo ending within 24h (flash).
    await prisma.client.product.update({
      where: { id: idOf("bissap") },
      data: { name: "Bissap rouge", origin: "Sénégal", catalogProductId: await sheet("bissap", "Fleurs"), compareAtPrice: 3, expiresAt: new Date(Date.now() + 24 * hour) },
    });
    await prisma.client.product.update({
      where: { id: idOf("gombo") },
      data: { origin: "Côte d'Ivoire", catalogProductId: await sheet("gombo", "Légumes-fruits"), compareAtPrice: 5, promoEndsAt: new Date(Date.now() + 2 * hour) },
    });
    await prisma.client.product.update({ where: { id: idOf("attieke") }, data: { name: "Attiéké frais", origin: "Côte d'Ivoire" } });
    await prisma.client.product.update({ where: { id: idOf("vieux") }, data: { createdAt: new Date(Date.now() - 30 * 24 * 3_600_000) } });
  });

  afterAll(async () => {
    await deleteTestShop(prisma, FILTER_SHOP);
    await app.close();
  });

  it("keeps in-stock products only, and lists the aisle's origins whatever the filters", async () => {
    const response = await list("inStock=true&origins=Sénégal");
    expect(slugsOf(response)).toEqual(["bissap"]);
    expect(response.body.data.origins).toEqual(["Côte d'Ivoire", "Sénégal"]);
    expect(slugsOf(await list("inStock=true"))).toEqual(["bissap", "gombo", "vieux"]);
  });

  it("filters on a price range (lower bound inclusive, upper exclusive) and on origins", async () => {
    expect(slugsOf(await list("minPrice=3&maxPrice=6"))).toEqual(["gombo", "vieux"]);
    expect(slugsOf(await list("maxPrice=4"))).toEqual(["bissap"]);
    expect(slugsOf(await list(`origins=${encodeURIComponent("Côte d'Ivoire")}`))).toEqual(["attieke", "gombo"]);
  });

  it("filters on the price a customer pays: the regular one once a promotion is over", async () => {
    const attieke = await prisma.client.product.findFirstOrThrow({ where: { shop: { slug: FILTER_SHOP }, slug: "attieke" } });
    // A promotion that ended yesterday: 2 € is still stored, 5,50 € applies again.
    await prisma.client.product.update({ where: { id: attieke.id }, data: { price: 2, compareAtPrice: 5.5, promoEndsAt: new Date(Date.now() - 24 * 3_600_000) } });
    try {
      expect([...slugsOf(await list("minPrice=3&maxPrice=6"))].sort()).toEqual(["attieke", "gombo", "vieux"]);
      expect(slugsOf(await list("maxPrice=4"))).toEqual(["bissap"]);
    } finally {
      await prisma.client.product.update({ where: { id: attieke.id }, data: { price: attieke.price, compareAtPrice: attieke.compareAtPrice, promoEndsAt: attieke.promoEndsAt } });
    }
  });

  it("searches within the shop, lists recent products and products already sold", async () => {
    expect(slugsOf(await list("q=BISSAP"))).toEqual(["bissap"]);
    expect(slugsOf(await list("filter=new"))).toEqual(["attieke", "bissap", "gombo"]);
    expect((await list("filter=best")).body.data.totalCount).toBe(0);
  });

  it("finds a product whatever the accents, a close spelling or another name for it", async () => {
    expect(slugsOf(await list("q=atieke"))).toEqual(["attieke"]);
    expect(slugsOf(await list(`q=${encodeURIComponent("ATTIÉKÉ")}`))).toEqual(["attieke"]);
    expect(slugsOf(await list("q=bisap"))).toEqual(["bissap"]);
    expect(slugsOf(await list("q=okra"))).toEqual(["gombo"]);
    expect(slugsOf(await list("q=zzzz"))).toEqual([]);
  });

  it("narrows the running promotions to flash sales or short-dated (anti-gaspi) products", async () => {
    expect(slugsOf(await list("filter=promo"))).toEqual(["bissap", "gombo"]);
    expect(slugsOf(await list("filter=promo&promoKind=flash"))).toEqual(["gombo"]);
    expect(slugsOf(await list("filter=promo&promoKind=anti-gaspi"))).toEqual(["bissap"]);
  });

  it("narrows an aisle to a sub-aisle and lists the sub-aisles under the aisle", async () => {
    expect(slugsOf(await list("rayon=fruits&sous=Fleurs"))).toEqual(["bissap"]);
    const categories = await request(app.getHttpServer()).get(`/api/v1/shops/${FILTER_SHOP}/categories`).expect(200);
    expect(categories.body.data.categories).toEqual([expect.objectContaining({ slug: "fruits", subcategories: ["Fleurs", "Légumes-fruits"] })]);
  });
});
