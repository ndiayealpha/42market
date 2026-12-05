import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { OrderLifecycleService } from "../src/orders/order-lifecycle.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { createTestShop, deleteTestShop, deleteTestUsers, type FixtureProduct, validPickupSlot } from "./helpers/shop-fixture.js";

const SHOP = "e2e-lifecycle-shop";

/** The whole life of an order: placed → cancelled by the customer, expired uncollected, or collected with the pickup code. */
describe("Order lifecycle (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let lifecycle: OrderLifecycleService;
  const sentEmails: SentEmail[] = [];
  const emails = { owner: "e2e-lifecycle-owner@example.com", customer: "e2e-lifecycle-customer@example.com", other: "e2e-lifecycle-other@example.com" };
  let owner: { userId: string; accessToken: string };
  let customer: { userId: string; accessToken: string };
  let other: { userId: string; accessToken: string };
  let shopId: string;
  let products: FixtureProduct[];

  const auth = (user: { accessToken: string }) => ({ Authorization: `Bearer ${user.accessToken}` });
  const stockOf = async (product: FixtureProduct) => (await prisma.client.product.findUniqueOrThrow({ where: { id: product.id } })).stockQuantity;
  const merchantOrder = (orderId: string) => `/api/v1/merchant/shops/${shopId}/orders/${orderId}`;

  function placeOrder(lines: Array<{ product: FixtureProduct; quantity: number }>, overrides: Record<string, unknown> = {}) {
    return request(app.getHttpServer())
      .post("/api/v1/orders")
      .set(auth(customer))
      .send({
        storeSlug: SHOP,
        storeName: "x",
        lines: lines.map(({ product, quantity }) => ({ id: product.id, productId: product.id, name: "x", packagingLabel: "x", quantity, unitPrice: 1, image: { alt: "x" } })),
        slot: validPickupSlot(),
        paymentMethod: "onsite",
        ...overrides,
      });
  }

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
    lifecycle = moduleFixture.get(OrderLifecycleService);

    await deleteTestShop(prisma, SHOP);
    await deleteTestUsers(prisma, Object.values(emails));
    owner = await registerAndLogin(app, sentEmails, { email: emails.owner, firstName: "Awa" });
    customer = await registerAndLogin(app, sentEmails, { email: emails.customer, firstName: "Jane", lastName: "Doe" });
    other = await registerAndLogin(app, sentEmails, { email: emails.other });
    ({ shopId, products } = await createTestShop(prisma, {
      slug: SHOP,
      members: [{ userId: owner.userId, role: "OWNER" }],
      products: [
        { slug: "mangue", price: 2, stockQuantity: 50 },
        { slug: "papaye", price: 3, stockQuantity: 50 },
      ],
    }));
  });

  afterAll(async () => {
    await deleteTestShop(prisma, SHOP);
    await deleteTestUsers(prisma, Object.values(emails));
    await app.close();
  });

  describe("checkout", () => {
    it("refuses online payment until a payment provider exists", async () => {
      const response = await placeOrder([{ product: products[0], quantity: 1 }], { paymentMethod: "online" });
      expect(response.status).toBe(400);
      expect(response.body.code).toBe("PAYMENT_METHOD_UNAVAILABLE");
    });

    it("refuses a pickup window outside the shop's opening hours", async () => {
      const tomorrow = validPickupSlot();
      const night = { kind: "window", startIso: new Date(new Date(tomorrow.startIso).getTime() + 12 * 3_600_000).toISOString(), endIso: new Date(new Date(tomorrow.endIso).getTime() + 12 * 3_600_000).toISOString() };
      const response = await placeOrder([{ product: products[0], quantity: 1 }], { slot: night });
      expect(response.status).toBe(400);
      expect(response.body.code).toBe("SLOT_UNAVAILABLE");
    });

    it("logs the order's creation", async () => {
      const placed = await placeOrder([{ product: products[0], quantity: 1 }]).expect(201);
      expect(placed.body.data).toMatchObject({ canCancel: true, cancelledBy: null });
      const events = await prisma.client.orderEvent.findMany({ where: { orderId: placed.body.data.id } });
      expect(events).toEqual([expect.objectContaining({ type: "PLACED", actor: "CUSTOMER", actorUserId: customer.userId })]);
    });
  });

  describe("customer cancellation", () => {
    it("cancels an order the shop hasn't started and puts the units back", async () => {
      const before = await stockOf(products[0]);
      const placed = await placeOrder([{ product: products[0], quantity: 3 }]).expect(201);
      expect(await stockOf(products[0])).toBe(before - 3);

      const cancelled = await request(app.getHttpServer()).post(`/api/v1/orders/${placed.body.data.id}/cancel`).set(auth(customer)).expect(200);
      expect(cancelled.body.data).toMatchObject({ status: "CANCELLED", cancelledBy: "CUSTOMER", canCancel: false });
      expect(await stockOf(products[0])).toBe(before);

      // Not twice (no double restock), and the shop sees who cancelled.
      await request(app.getHttpServer()).post(`/api/v1/orders/${placed.body.data.id}/cancel`).set(auth(customer)).expect(409);
      expect(await stockOf(products[0])).toBe(before);
      const board = await request(app.getHttpServer()).get(merchantOrder(placed.body.data.id)).set(auth(owner)).expect(200);
      expect(board.body.data).toMatchObject({ status: "refuse", cancelledBy: "CUSTOMER", refusalReasonId: null });
    });

    it("can't cancel once the shop started preparing, nor someone else's order", async () => {
      const placed = await placeOrder([{ product: products[0], quantity: 1 }]).expect(201);
      const orderId = placed.body.data.id;
      await request(app.getHttpServer()).post(`/api/v1/orders/${orderId}/cancel`).set(auth(other)).expect(404);

      await request(app.getHttpServer()).patch(merchantOrder(orderId)).set(auth(owner)).send({ status: "en-preparation" }).expect(200);
      const tooLate = await request(app.getHttpServer()).post(`/api/v1/orders/${orderId}/cancel`).set(auth(customer));
      expect(tooLate.status).toBe(409);
      expect(tooLate.body.code).toBe("ORDER_NOT_CANCELLABLE");
      const view = await request(app.getHttpServer()).get(`/api/v1/orders/${orderId}`).set(auth(customer)).expect(200);
      expect(view.body.data).toMatchObject({ status: "PREPARING", canCancel: false });
    });

    it("the shop can't move an order the customer just cancelled", async () => {
      const placed = await placeOrder([{ product: products[0], quantity: 1 }]).expect(201);
      await request(app.getHttpServer()).post(`/api/v1/orders/${placed.body.data.id}/cancel`).set(auth(customer)).expect(200);
      await request(app.getHttpServer()).patch(merchantOrder(placed.body.data.id)).set(auth(owner)).send({ status: "en-preparation" }).expect(409);
    });
  });

  describe("missing items", () => {
    it("doesn't charge nor restock an item the shop marked missing", async () => {
      const before = { mangue: await stockOf(products[0]), papaye: await stockOf(products[1]) };
      const placed = await placeOrder([
        { product: products[0], quantity: 2 },
        { product: products[1], quantity: 1 },
      ]).expect(201);
      const orderId = placed.body.data.id;
      const board = await request(app.getHttpServer()).patch(merchantOrder(orderId)).set(auth(owner)).send({ status: "en-preparation" }).expect(200);
      const items: Array<{ id: string; productId: string }> = board.body.data.items;
      const mangue = items.find((item) => item.productId === products[0].id)!;
      const papaye = items.find((item) => item.productId === products[1].id)!;
      await request(app.getHttpServer()).patch(`${merchantOrder(orderId)}/items/${papaye.id}`).set(auth(owner)).send({ isAvailable: false }).expect(200);
      await request(app.getHttpServer()).patch(`${merchantOrder(orderId)}/items/${mangue.id}`).set(auth(owner)).send({ isPacked: true }).expect(200);
      await request(app.getHttpServer()).patch(merchantOrder(orderId)).set(auth(owner)).send({ status: "pret" }).expect(200);

      const history = await request(app.getHttpServer()).get("/api/v1/orders").set(auth(customer)).expect(200);
      expect(history.body.data.orders.find((entry: { id: string }) => entry.id === orderId)).toMatchObject({ amount: 4 });
      const view = await request(app.getHttpServer()).get(`/api/v1/orders/${orderId}`).set(auth(customer)).expect(200);
      expect(view.body.data.items.find((item: { productId: string }) => item.productId === products[1].id)).toMatchObject({ isAvailable: false });

      // Uncollected: expiry gives back the mangues, not the missing papaye.
      await prisma.client.order.update({ where: { id: orderId }, data: { pickupEndAt: new Date(Date.now() - 25 * 3_600_000) } });
      await lifecycle.expireOverdue(new Date(), { shopId });
      expect(await stockOf(products[0])).toBe(before.mangue);
      expect(await stockOf(products[1])).toBe(before.papaye - 1);
    });

    it("can't mark an order ready when nothing is available", async () => {
      const placed = await placeOrder([{ product: products[1], quantity: 1 }]).expect(201);
      const orderId = placed.body.data.id;
      const board = await request(app.getHttpServer()).patch(merchantOrder(orderId)).set(auth(owner)).send({ status: "en-preparation" }).expect(200);
      await request(app.getHttpServer()).patch(`${merchantOrder(orderId)}/items/${board.body.data.items[0].id}`).set(auth(owner)).send({ isAvailable: false }).expect(200);
      const ready = await request(app.getHttpServer()).patch(merchantOrder(orderId)).set(auth(owner)).send({ status: "pret" });
      expect(ready.status).toBe(409);
      expect(ready.body.code).toBe("ORDER_EMPTY");
    });
  });

  describe("expiry", () => {
    it("cancels open orders 24h after their pickup window and releases the stock — once", async () => {
      const before = await stockOf(products[0]);
      const stale = await placeOrder([{ product: products[0], quantity: 4 }]).expect(201);
      const recent = await placeOrder([{ product: products[0], quantity: 1 }]).expect(201);
      await prisma.client.order.update({ where: { id: stale.body.data.id }, data: { pickupEndAt: new Date(Date.now() - 25 * 3_600_000) } });
      await prisma.client.order.update({ where: { id: recent.body.data.id }, data: { pickupEndAt: new Date(Date.now() - 23 * 3_600_000) } });

      await lifecycle.expireOverdue(new Date(), { shopId });
      await lifecycle.expireOverdue(new Date(), { shopId });

      const staleView = await request(app.getHttpServer()).get(`/api/v1/orders/${stale.body.data.id}`).set(auth(customer)).expect(200);
      expect(staleView.body.data).toMatchObject({ status: "CANCELLED", cancelledBy: "SYSTEM" });
      const recentView = await request(app.getHttpServer()).get(`/api/v1/orders/${recent.body.data.id}`).set(auth(customer)).expect(200);
      expect(recentView.body.data.status).toBe("PREPARING");
      expect(await stockOf(products[0])).toBe(before - 1);
      expect(await prisma.client.orderEvent.count({ where: { orderId: stale.body.data.id, type: "EXPIRED", actor: "SYSTEM" } })).toBe(1);
    });
  });

  describe("pickup code", () => {
    it("locks the counter out after 5 wrong codes", async () => {
      const placed = await placeOrder([{ product: products[0], quantity: 1 }]).expect(201);
      const orderId = placed.body.data.id;
      await request(app.getHttpServer()).patch(merchantOrder(orderId)).set(auth(owner)).send({ status: "pret" }).expect(409); // not packed
      const board = await request(app.getHttpServer()).get(merchantOrder(orderId)).set(auth(owner)).expect(200);
      await request(app.getHttpServer()).patch(`${merchantOrder(orderId)}/items/${board.body.data.items[0].id}`).set(auth(owner)).send({ isPacked: true }).expect(200);
      await request(app.getHttpServer()).patch(merchantOrder(orderId)).set(auth(owner)).send({ status: "pret" }).expect(200);

      const { pin } = await prisma.client.order.findUniqueOrThrow({ where: { id: orderId } });
      const wrong = pin === "123456" ? "654321" : "123456";
      for (let attempt = 0; attempt < 5; attempt += 1) {
        await request(app.getHttpServer()).patch(merchantOrder(orderId)).set(auth(owner)).send({ status: "termine", pin: wrong }).expect(400);
      }
      const locked = await request(app.getHttpServer()).patch(merchantOrder(orderId)).set(auth(owner)).send({ status: "termine", pin });
      expect(locked.status).toBe(409);
      expect(locked.body.code).toBe("PICKUP_CODE_LOCKED");
    });
  });
});
