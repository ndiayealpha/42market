import {
  recipesPageResponseSchema,
  accountProfileResponseSchema,
  accountSettingsResponseSchema,
  cartResponseSchema,
  favoriteIdsResponseSchema,
  geoZoneResponseSchema,
  homePromosResponseSchema,
  merchantOrderDtoSchema,
  merchantActivityResponseSchema,
  merchantOrdersPageResponseSchema,
  merchantStatsResponseSchema,
  merchantProfileDtoSchema,
  merchantStockItemDtoSchema,
  merchantStockPageResponseSchema,
  myShopSchema,
  notificationCountsResponseSchema,
  notificationsPageResponseSchema,
  orderDtoSchema,
  orderHistoryPageResponseSchema,
  personalInfoSchema,
  productDtoSchema,
  productsPageSchema,
  promotionFiguresSchema,
  promotionsByShopSchema,
  shopCategorySchema,
  shopDetailSchema,
  shopReviewsPageResponseSchema,
  shopSummarySchema,
} from "@42markets/contracts";
import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";
import { z } from "zod";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { createTestShop, deleteTestShop, deleteTestUsers, type FixtureProduct, validPickupSlot } from "./helpers/shop-fixture.js";

const SHOP = "e2e-contracts-shop";

/**
 * apps/web compiles against @42markets/contracts — this suite proves apps/api
 * really sends those shapes, endpoint by endpoint, so a drift (a renamed
 * field, a nullable column, a bare date where a timestamp is promised) fails
 * here instead of crashing a page.
 */
function expectContract(schema: z.ZodType, data: unknown): void {
  const result = schema.safeParse(data);
  if (!result.success) throw new Error(`Response breaks its contract:\n${z.prettifyError(result.error)}\n${JSON.stringify(data, null, 2)}`);
}

describe("API ↔ @42markets/contracts (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentEmails: SentEmail[] = [];
  const emails = { owner: "e2e-contracts-owner@example.com", customer: "e2e-contracts-customer@example.com" };
  let owner: { userId: string; accessToken: string };
  let customer: { userId: string; accessToken: string };
  let shopId: string;
  let products: FixtureProduct[];
  let orderId: string;

  const auth = (user: { accessToken: string }) => ({ Authorization: `Bearer ${user.accessToken}` });
  const get = async (path: string, user?: { accessToken: string }) => {
    const call = request(app.getHttpServer()).get(path);
    const response = await (user ? call.set(auth(user)) : call).expect(200);
    return response.body.data;
  };

  beforeAll(async () => {
    const mailerMock: Partial<MailerService> = {
      sendVerificationEmail: async (to, _firstName, token) => {
        sentEmails.push({ to, token, kind: "verify" });
      },
      sendPasswordResetEmail: async () => {},
    };
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(MailerService).useValue(mailerMock).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = moduleFixture.get(PrismaService);

    await deleteTestShop(prisma, SHOP);
    await deleteTestUsers(prisma, Object.values(emails));
    owner = await registerAndLogin(app, sentEmails, { email: emails.owner, firstName: "Awa" });
    customer = await registerAndLogin(app, sentEmails, { email: emails.customer, firstName: "Jane", lastName: "Doe" });

    ({ shopId, products } = await createTestShop(prisma, {
      slug: SHOP,
      members: [{ userId: owner.userId, role: "OWNER" }],
      products: [
        { slug: "mangue", price: 2, stockQuantity: 10 },
        { slug: "goyave", price: 1.5, compareAtPrice: 2, stockQuantity: 3 },
      ],
    }));

    const order = await request(app.getHttpServer())
      .post("/api/v1/orders")
      .set(auth(customer))
      .send({
        storeSlug: SHOP,
        storeName: "x",
        lines: [{ id: products[0].id, productId: products[0].id, name: "x", packagingLabel: "x", quantity: 2, unitPrice: 2, image: { alt: "x" } }],
        slot: validPickupSlot(),
        paymentMethod: "onsite",
      })
      .expect(201);
    expectContract(orderDtoSchema, order.body.data);
    orderId = order.body.data.id;
  });

  afterAll(async () => {
    await deleteTestShop(prisma, SHOP);
    await deleteTestUsers(prisma, Object.values(emails));
    await app.close();
  });

  it("public catalog: shops, categories, products", async () => {
    expectContract(recipesPageResponseSchema, await get("/api/v1/recipes?limit=3"));
    expectContract(z.object({ shops: z.array(shopSummarySchema) }), await get("/api/v1/shops"));
    expectContract(z.object({ shop: shopDetailSchema }), await get(`/api/v1/shops/${SHOP}`));
    expectContract(z.object({ categories: z.array(shopCategorySchema) }), await get(`/api/v1/shops/${SHOP}/categories`));
    expectContract(productsPageSchema, await get(`/api/v1/shops/${SHOP}/products`));
    expectContract(z.object({ product: productDtoSchema, similar: z.array(productDtoSchema) }), await get(`/api/v1/shops/${SHOP}/products/mangue`));
    expectContract(z.object({ bestSellers: z.array(z.object({ rank: z.number().int(), product: productDtoSchema })) }), await get(`/api/v1/shops/${SHOP}/best-sellers`));
    expectContract(shopReviewsPageResponseSchema, await get(`/api/v1/shops/${SHOP}/reviews`));
    expectContract(z.object({ products: z.array(productDtoSchema) }), await get(`/api/v1/products?ids=${products.map((product) => product.id).join(",")}`));
    expectContract(promotionsByShopSchema, await get("/api/v1/promotions/by-shop?perShop=5"));
    expectContract(promotionFiguresSchema, await get(`/api/v1/promotions/figures?shops=${SHOP}`));
    expectContract(geoZoneResponseSchema, await get("/api/v1/geo/zone?lat=45.44&lng=4.39"));
    expectContract(geoZoneResponseSchema, await get("/api/v1/geo/zone?lat=43.3&lng=5.4"));
    expectContract(homePromosResponseSchema, await get("/api/v1/home-promos"));
    expectContract(homePromosResponseSchema, await get("/api/v1/home-promos?lat=45.44&lng=4.39"));
  });

  it("customer space: orders, account, cart, favorites, notifications", async () => {
    expectContract(orderDtoSchema, await get(`/api/v1/orders/${orderId}`, customer));
    expectContract(orderDtoSchema.nullable(), await get("/api/v1/orders/active", customer));
    expectContract(orderHistoryPageResponseSchema, await get("/api/v1/orders", customer));
    expectContract(accountProfileResponseSchema, await get("/api/v1/account/profile", customer));
    expectContract(accountSettingsResponseSchema, await get("/api/v1/account/settings", customer));
    expectContract(personalInfoSchema, await get("/api/v1/account/personal-info", customer));
    expectContract(cartResponseSchema, await get("/api/v1/cart", customer));
    expectContract(favoriteIdsResponseSchema, await get("/api/v1/favorites?kind=product", customer));
    expectContract(notificationsPageResponseSchema, await get("/api/v1/notifications?status=all&category=all&cursor=0", customer));
    expectContract(notificationCountsResponseSchema, await get("/api/v1/notifications/counts?status=all", customer));
  });

  it("merchant space: shops, profile, stock, orders", async () => {
    const base = `/api/v1/merchant/shops/${shopId}`;
    expectContract(z.object({ shops: z.array(myShopSchema) }), await get("/api/v1/me/shops", owner));
    expectContract(merchantProfileDtoSchema, await get(`${base}/profile`, owner));
    expectContract(merchantStockPageResponseSchema, await get(`${base}/products`, owner));
    expectContract(merchantStockPageResponseSchema, await get(`${base}/products?filtre=promo&q=a&cursor=0&limit=5`, owner));
    expectContract(merchantStockItemDtoSchema, await get(`${base}/products/${products[1].id}`, owner));
    expectContract(merchantOrdersPageResponseSchema, await get(`${base}/orders`, owner));
    expectContract(merchantOrdersPageResponseSchema, await get(`${base}/orders?filtre=termine&q=cmd&cursor=0&limit=5`, owner));
    expectContract(merchantStatsResponseSchema, await get(`${base}/stats`, owner));
    expectContract(merchantActivityResponseSchema, await get(`${base}/activity?since=${encodeURIComponent(new Date(Date.now() - 60_000).toISOString())}`, owner));
    expectContract(merchantOrderDtoSchema, await get(`${base}/orders/${orderId}`, owner));
  });
});
