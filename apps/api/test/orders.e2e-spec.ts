import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { createTestShop, deleteTestShop, deleteTestUsers, type FixtureProduct, validPickupSlot } from "./helpers/shop-fixture.js";

const SHOP_SLUG = "e2e-orders-shop";

describe("OrdersController (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let userA: { userId: string; accessToken: string };
  let userB: { userId: string; accessToken: string };
  const emailA = "e2e-orders-a@example.com";
  const emailB = "e2e-orders-b@example.com";
  const sentEmails: SentEmail[] = [];

  let product: FixtureProduct;
  let scarce: FixtureProduct;
  /** A cart line as the browser sends it — name/price are deliberately wrong: the API must ignore them. */
  const lineFor = (target: FixtureProduct, quantity: number) => ({
    id: `line-${target.slug}`,
    productId: target.id,
    name: "Nom falsifié",
    packagingLabel: "500g",
    quantity,
    unitPrice: 0.01,
    image: { alt: "x" },
  });

  beforeAll(async () => {
    const mailerMock: Partial<MailerService> = {
      sendVerificationEmail: async (to, _firstName, token) => {
        sentEmails.push({ to, token, kind: "verify" });
      },
      sendPasswordResetEmail: async () => {},
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailerService)
      .useValue(mailerMock)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    prisma = moduleFixture.get(PrismaService);
    await deleteTestShop(prisma, SHOP_SLUG);
    await deleteTestUsers(prisma, [emailA, emailB]);
    const shop = await createTestShop(prisma, {
      slug: SHOP_SLUG,
      products: [
        { slug: "attieke", price: 3.5, stockQuantity: 10 },
        { slug: "dernier", price: 2, stockQuantity: 1 },
      ],
    });
    [product, scarce] = shop.products;

    userA = await registerAndLogin(app, sentEmails, { email: emailA });
    userB = await registerAndLogin(app, sentEmails, { email: emailB });
  });

  afterAll(async () => {
    await deleteTestShop(prisma, SHOP_SLUG);
    await deleteTestUsers(prisma, [emailA, emailB]);
    await app.close();
  });

  it("rejects placing an order with an empty cart", async () => {
    const response = await request(app.getHttpServer())
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${userA.accessToken}`)
      .send({ storeSlug: SHOP_SLUG, storeName: "x", lines: [], slot: { kind: "express" }, paymentMethod: "onsite" });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe("EMPTY_CART");
  });

  it("rejects a pickup window that has already passed", async () => {
    const response = await request(app.getHttpServer())
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${userA.accessToken}`)
      .send({
        storeSlug: SHOP_SLUG,
        storeName: "x",
        lines: [lineFor(product, 1)],
        slot: { kind: "window", startIso: "2020-01-01T10:00:00Z", endIso: "2020-01-01T11:00:00Z" },
        paymentMethod: "onsite",
      });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe("SLOT_UNAVAILABLE");
  });

  let orderId: string;

  it("rejects a product the shop doesn't sell", async () => {
    const response = await request(app.getHttpServer())
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${userA.accessToken}`)
      .send({ storeSlug: SHOP_SLUG, storeName: "x", lines: [{ ...lineFor(product, 1), productId: "not-a-product" }], slot: validPickupSlot(), paymentMethod: "onsite" });
    expect(response.status).toBe(409);
    expect(response.body.code).toBe("PRODUCTS_UNAVAILABLE");
  });

  it("rejects an order for more units than in stock, without reserving anything", async () => {
    const response = await request(app.getHttpServer())
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${userA.accessToken}`)
      .send({ storeSlug: SHOP_SLUG, storeName: "x", lines: [lineFor(product, 1), lineFor(scarce, 2)], slot: validPickupSlot(), paymentMethod: "onsite" });
    expect(response.status).toBe(409);
    expect(response.body.code).toBe("INSUFFICIENT_STOCK");
    const untouched = await prisma.client.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(untouched.stockQuantity).toBe(10);
  });

  it("creates an order priced from the catalog (never the client), reserves stock and clears the cart", async () => {
    await request(app.getHttpServer())
      .put("/api/v1/cart")
      .set("Authorization", `Bearer ${userA.accessToken}`)
      .send({ storeSlug: SHOP_SLUG, storeName: "x", lines: [lineFor(product, 2)] });

    const response = await request(app.getHttpServer())
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${userA.accessToken}`)
      .send({ storeSlug: SHOP_SLUG, storeName: "x", lines: [lineFor(product, 2)], slot: validPickupSlot(), paymentMethod: "onsite", note: "Merci !" });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      status: "PREPARING",
      storeSlug: SHOP_SLUG,
      storeName: `Shop ${SHOP_SLUG}`,
      isPaid: false,
      refusalReason: null,
      items: [expect.objectContaining({ productId: product.id, quantity: 2, unitPrice: 3.5, name: `Produit ${product.slug}` })],
    });
    expect(response.body.data.pin).toMatch(/^\d{6}$/);
    orderId = response.body.data.id;

    const reserved = await prisma.client.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(reserved.stockQuantity).toBe(8);

    const cart = await request(app.getHttpServer()).get("/api/v1/cart").set("Authorization", `Bearer ${userA.accessToken}`);
    expect(cart.body.data.lines).toEqual([]);
  });

  it("lists the order in history and as the active order", async () => {
    const history = await request(app.getHttpServer()).get("/api/v1/orders").set("Authorization", `Bearer ${userA.accessToken}`);
    expect(history.body.data.orders).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: orderId, status: "PREPARING" })])
    );

    const active = await request(app.getHttpServer()).get("/api/v1/orders/active").set("Authorization", `Bearer ${userA.accessToken}`);
    expect(active.body.data.id).toBe(orderId);
  });

  it("returns the order detail to its owner", async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/orders/${orderId}`)
      .set("Authorization", `Bearer ${userA.accessToken}`);
    expect(response.status).toBe(200);
    expect(response.body.data.id).toBe(orderId);
  });

  it("hides the order from a different authenticated user (404, not 403)", async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/orders/${orderId}`)
      .set("Authorization", `Bearer ${userB.accessToken}`);
    expect(response.status).toBe(404);
    expect(response.body.code).toBe("ORDER_NOT_FOUND");
  });

  it("gives user B an empty history and no active order", async () => {
    const history = await request(app.getHttpServer()).get("/api/v1/orders").set("Authorization", `Bearer ${userB.accessToken}`);
    expect(history.body.data).toEqual({ orders: [], nextCursor: null, totalCount: 0 });

    const active = await request(app.getHttpServer()).get("/api/v1/orders/active").set("Authorization", `Bearer ${userB.accessToken}`);
    expect(active.body.data).toBeNull();
  });
});
