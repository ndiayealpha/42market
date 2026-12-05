import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { OrderLifecycleService } from "../src/orders/order-lifecycle.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { createTestShop, deleteTestShop, deleteTestUsers, type FixtureProduct, validPickupSlot } from "./helpers/shop-fixture.js";

const SHOP = "e2e-notices-shop";

/** Lot 5: what the customer is told about their order, the merchant dashboard's figures, and paged lists. */
describe("Order notifications, merchant stats and pagination (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let lifecycle: OrderLifecycleService;
  const sentEmails: SentEmail[] = [];
  const orderNotices: Array<{ to: string; subject: string }> = [];
  const emails = { owner: "e2e-notices-owner@example.com", customer: "e2e-notices-customer@example.com" };
  let owner: { userId: string; accessToken: string };
  let customer: { userId: string; accessToken: string };
  let shopId: string;
  let products: FixtureProduct[];

  const auth = (user: { accessToken: string }) => ({ Authorization: `Bearer ${user.accessToken}` });
  const merchant = (path: string) => `/api/v1/merchant/shops/${shopId}${path}`;
  const noticesTo = (subjectPart: string) => orderNotices.filter((notice) => notice.to === emails.customer && notice.subject.includes(subjectPart));
  const inApp = (orderReference: string) =>
    prisma.client.notification.findMany({ where: { userId: customer.userId, payload: { path: ["orderReference"], equals: orderReference } }, orderBy: { createdAt: "asc" } });

  async function placeOrder(quantity = 1, product = products[0]): Promise<{ id: string; reference: string }> {
    const placed = await request(app.getHttpServer())
      .post("/api/v1/orders")
      .set(auth(customer))
      .send({
        storeSlug: SHOP,
        storeName: "x",
        lines: [{ id: product.id, productId: product.id, name: "x", packagingLabel: "x", quantity, unitPrice: 1, image: { alt: "x" } }],
        slot: validPickupSlot(),
        paymentMethod: "onsite",
      })
      .expect(201);
    return { id: placed.body.data.id, reference: placed.body.data.reference };
  }

  async function markReady(orderId: string): Promise<void> {
    const board = await request(app.getHttpServer()).get(merchant(`/orders/${orderId}`)).set(auth(owner)).expect(200);
    for (const item of board.body.data.items) {
      await request(app.getHttpServer()).patch(merchant(`/orders/${orderId}/items/${item.id}`)).set(auth(owner)).send({ isPacked: true }).expect(200);
    }
    await request(app.getHttpServer()).patch(merchant(`/orders/${orderId}`)).set(auth(owner)).send({ status: "pret" }).expect(200);
  }

  beforeAll(async () => {
    const mailerMock: Partial<MailerService> = {
      sendVerificationEmail: async (to, _firstName, token) => {
        sentEmails.push({ to, token, kind: "verify" });
      },
      sendPasswordResetEmail: async () => {},
      sendOrderNotice: async (to, subject) => {
        orderNotices.push({ to, subject });
        return true;
      },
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
    ({ shopId, products } = await createTestShop(prisma, {
      slug: SHOP,
      members: [{ userId: owner.userId, role: "OWNER" }],
      products: [
        { slug: "mangue", price: 2, stockQuantity: 200 },
        { slug: "gombo", price: 3, stockQuantity: 4, lowStockThreshold: 5 },
      ],
    }));
  });

  afterAll(async () => {
    await deleteTestShop(prisma, SHOP);
    await deleteTestUsers(prisma, Object.values(emails));
    await app.close();
  });

  describe("customer notices", () => {
    it("tells the customer their order is ready — in the app, and by e-mail unless they opted out", async () => {
      const first = await placeOrder();
      await markReady(first.id);
      expect((await inApp(first.reference)).map((row) => row.type)).toEqual(["pickup-reminder"]);
      expect(noticesTo(`${first.reference} est prête`)).toHaveLength(1);

      await prisma.client.user.update({ where: { id: customer.userId }, data: { emailOnOrderReady: false } });
      try {
        const second = await placeOrder();
        await markReady(second.id);
        expect(await inApp(second.reference)).toHaveLength(1);
        expect(noticesTo(second.reference)).toHaveLength(0);
      } finally {
        await prisma.client.user.update({ where: { id: customer.userId }, data: { emailOnOrderReady: true } });
      }
    });

    it("tells the customer the shop refused the order, with the reason — always by e-mail", async () => {
      await prisma.client.user.update({ where: { id: customer.userId }, data: { emailOnOrderReady: false } });
      try {
        const order = await placeOrder();
        await request(app.getHttpServer()).patch(merchant(`/orders/${order.id}`)).set(auth(owner)).send({ status: "refuse", refusalReasonId: "rupture-stock" }).expect(200);
        const [card] = await inApp(order.reference);
        expect(card.type).toBe("order-cancelled");
        expect((card.payload as { description: string }).description).toContain("rupture de stock");
        expect(noticesTo(`${order.reference} a été annulée`)).toHaveLength(1);
      } finally {
        await prisma.client.user.update({ where: { id: customer.userId }, data: { emailOnOrderReady: true } });
      }
    });

    it("does not notify the customer about a cancellation they made themselves", async () => {
      const order = await placeOrder();
      await request(app.getHttpServer()).post(`/api/v1/orders/${order.id}/cancel`).set(auth(customer)).expect(200);
      expect(await inApp(order.reference)).toHaveLength(0);
      expect(noticesTo(order.reference)).toHaveLength(0);
    });

    it("tells the customer an uncollected order expired — once", async () => {
      const order = await placeOrder();
      await prisma.client.order.update({ where: { id: order.id }, data: { pickupEndAt: new Date(Date.now() - 25 * 3_600_000) } });
      await lifecycle.expireOverdue(new Date(), { shopId });
      await lifecycle.expireOverdue(new Date(), { shopId });
      const cards = await inApp(order.reference);
      expect(cards.map((row) => row.type)).toEqual(["order-cancelled"]);
      expect(noticesTo(`${order.reference} a expiré`)).toHaveLength(1);
    });

    it("reminds the customer once before the pickup window closes, unless the order just became ready", async () => {
      const now = new Date();
      const closingSoon = { pickupStartAt: new Date(now.getTime() - 40 * 60_000), pickupEndAt: new Date(now.getTime() + 20 * 60_000) };

      const waiting = await placeOrder();
      await markReady(waiting.id);
      await prisma.client.order.update({ where: { id: waiting.id }, data: closingSoon });
      // Ready for two hours already.
      await prisma.client.orderEvent.updateMany({ where: { orderId: waiting.id, type: "READY" }, data: { createdAt: new Date(now.getTime() - 2 * 3_600_000) } });

      const justReady = await placeOrder();
      await markReady(justReady.id);
      await prisma.client.order.update({ where: { id: justReady.id }, data: closingSoon });

      expect(await lifecycle.sendPickupReminders(now, { shopId })).toBe(1);
      expect(await lifecycle.sendPickupReminders(now, { shopId })).toBe(0);

      const cards = await inApp(waiting.reference);
      expect(cards).toHaveLength(2);
      expect((cards[1].payload as { title: string }).title).toContain("vous attend jusqu'à");
      expect(noticesTo(`${waiting.reference} vous attend`)).toHaveLength(1);
      expect(await prisma.client.orderEvent.count({ where: { orderId: waiting.id, type: "PICKUP_REMINDER_SENT" } })).toBe(1);
      expect(await inApp(justReady.reference)).toHaveLength(1);
    });

    it("pages and filters the notification feed in the database", async () => {
      const page = await request(app.getHttpServer()).get("/api/v1/notifications?status=all&category=avis-epiceries&cursor=0").set(auth(customer)).expect(200);
      const total = await prisma.client.notification.count({ where: { userId: customer.userId } });
      expect(page.body.data.totalCount).toBe(total);
      expect(page.body.data.notifications).toHaveLength(Math.min(8, total));
      expect(page.body.data.nextCursor).toBe(total > 8 ? 8 : null);

      const recipes = await request(app.getHttpServer()).get("/api/v1/notifications?status=all&category=recettes&cursor=0").set(auth(customer)).expect(200);
      expect(recipes.body.data).toEqual({ notifications: [], nextCursor: null, totalCount: 0 });

      const counts = await request(app.getHttpServer()).get("/api/v1/notifications/counts?status=unread").set(auth(customer)).expect(200);
      expect(counts.body.data.unread).toBe(total);
      expect(counts.body.data.byCategory.find((row: { category: string }) => row.category === "avis-epiceries")).toEqual({ category: "avis-epiceries", total, unread: total });
    });
  });

  describe("shop alerts", () => {
    it("e-mails the owner about a new order and a customer cancellation", async () => {
      const order = await placeOrder(2);
      const toOwner = orderNotices.filter((notice) => notice.to === emails.owner);
      expect(toOwner.filter((notice) => notice.subject.includes(`Nouvelle commande ${order.reference}`))).toHaveLength(1);
      await request(app.getHttpServer()).post(`/api/v1/orders/${order.id}/cancel`).set(auth(customer)).expect(200);
      expect(orderNotices.filter((notice) => notice.to === emails.owner && notice.subject.includes(`${order.reference} annulée par le client`))).toHaveLength(1);
    });

    it("lists new orders and customer cancellations since the last poll", async () => {
      const first = await request(app.getHttpServer()).get(merchant("/activity")).set(auth(owner)).expect(200);
      expect(first.body.data.events).toEqual([]);
      const since: string = first.body.data.untilIso;

      const order = await placeOrder();
      await request(app.getHttpServer()).post(`/api/v1/orders/${order.id}/cancel`).set(auth(customer)).expect(200);

      const next = await request(app.getHttpServer()).get(merchant(`/activity?since=${encodeURIComponent(since)}`)).set(auth(owner)).expect(200);
      const mine = next.body.data.events.filter((event: { orderId: string }) => event.orderId === order.id);
      expect(mine.map((event: { type: string }) => event.type)).toEqual(["NEW_ORDER", "CANCELLED_BY_CUSTOMER"]);
      expect(mine[0]).toMatchObject({ orderNumber: order.reference, customerName: "Jane D." });

      await request(app.getHttpServer()).get(merchant("/activity?since=pas-une-date")).set(auth(owner)).expect(400);
      await request(app.getHttpServer()).get(merchant("/activity")).set(auth(customer)).expect(404);
    });
  });

  describe("merchant stats", () => {
    it("counts orders per chip, today's revenue from collected orders, and low stock", async () => {
      const before = await request(app.getHttpServer()).get(merchant("/stats")).set(auth(owner)).expect(200);

      const order = await placeOrder(3); // 3 × 2 €
      await markReady(order.id);
      const { pin } = await prisma.client.order.findUniqueOrThrow({ where: { id: order.id } });
      await request(app.getHttpServer()).patch(merchant(`/orders/${order.id}`)).set(auth(owner)).send({ status: "termine", pin }).expect(200);
      const waiting = await placeOrder();

      const after = await request(app.getHttpServer()).get(merchant("/stats")).set(auth(owner)).expect(200);
      expect(after.body.data.revenue.today).toBe(before.body.data.revenue.today + 6);
      expect(after.body.data.revenue.completedToday).toBe(before.body.data.revenue.completedToday + 1);
      expect(after.body.data.orderCounts.termine).toBe(before.body.data.orderCounts.termine + 1);
      expect(after.body.data.orderCounts["a-preparer"]).toBe(before.body.data.orderCounts["a-preparer"] + 1);
      expect(after.body.data.orderCounts.toutes).toBe(before.body.data.orderCounts.toutes + 2);
      // Gombo: 4 left with an alert at 5.
      expect(after.body.data.lowStockCount).toBe(1);

      await request(app.getHttpServer()).post(`/api/v1/orders/${waiting.id}/cancel`).set(auth(customer)).expect(200);
    });

    it("is not readable by a customer", async () => {
      await request(app.getHttpServer()).get(merchant("/stats")).set(auth(customer)).expect(404);
    });
  });

  describe("pagination", () => {
    it("pages the merchant's orders per chip and searches by number", async () => {
      const all = await request(app.getHttpServer()).get(merchant("/orders?filtre=termine&limit=2")).set(auth(owner)).expect(200);
      const { totalCount } = all.body.data;
      expect(totalCount).toBeGreaterThan(2);
      expect(all.body.data.orders).toHaveLength(2);
      expect(all.body.data.nextCursor).toBe(2);
      expect(all.body.data.orders.every((order: { status: string }) => order.status === "termine" || order.status === "refuse")).toBe(true);

      const rest = await request(app.getHttpServer()).get(merchant(`/orders?filtre=termine&limit=50&cursor=2`)).set(auth(owner)).expect(200);
      expect(rest.body.data.orders).toHaveLength(totalCount - 2);
      expect(rest.body.data.nextCursor).toBeNull();
      const ids = new Set([...all.body.data.orders, ...rest.body.data.orders].map((order: { id: string }) => order.id));
      expect(ids.size).toBe(totalCount);

      const target = rest.body.data.orders[0];
      const found = await request(app.getHttpServer()).get(merchant(`/orders?filtre=toutes&q=${target.number.toLowerCase()}`)).set(auth(owner)).expect(200);
      expect(found.body.data.orders.map((order: { id: string }) => order.id)).toEqual([target.id]);

      const byName = await request(app.getHttpServer()).get(merchant("/orders?q=jane")).set(auth(owner)).expect(200);
      expect(byName.body.data.totalCount).toBe((await request(app.getHttpServer()).get(merchant("/orders")).set(auth(owner))).body.data.totalCount);

      await request(app.getHttpServer()).get(merchant("/orders?limit=500")).set(auth(owner)).expect(400);
    });

    it("pages the customer's order history, newest first", async () => {
      const first = await request(app.getHttpServer()).get("/api/v1/orders?limit=3").set(auth(customer)).expect(200);
      const { totalCount } = first.body.data;
      expect(first.body.data.orders).toHaveLength(3);
      expect(first.body.data.nextCursor).toBe(3);
      const dates = first.body.data.orders.map((order: { dateIso: string }) => order.dateIso);
      expect([...dates].sort().reverse()).toEqual(dates);

      const last = await request(app.getHttpServer()).get(`/api/v1/orders?cursor=${totalCount - 1}`).set(auth(customer)).expect(200);
      expect(last.body.data.orders).toHaveLength(1);
      expect(last.body.data.nextCursor).toBeNull();
    });
  });
});
