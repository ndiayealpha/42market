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
