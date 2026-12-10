import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { OrderLifecycleService } from "../src/orders/order-lifecycle.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { createTestShop, deleteTestShop, deleteTestUsers, type FixtureProduct, validPickupSlot } from "./helpers/shop-fixture.js";

const SHOP = "e2e-acceptance-shop";

/** The shop accepts each new order before a deadline; past it, the order is cancelled and everyone told. */
describe("Order acceptance (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let lifecycle: OrderLifecycleService;
  const sentEmails: SentEmail[] = [];
  const orderNotices: Array<{ to: string; subject: string }> = [];
  const emails = { owner: "e2e-acceptance-owner@example.com", customer: "e2e-acceptance-customer@example.com" };
  let owner: { userId: string; accessToken: string };
  let customer: { userId: string; accessToken: string };
  let shopId: string;
  let products: FixtureProduct[];

  const auth = (user: { accessToken: string }) => ({ Authorization: `Bearer ${user.accessToken}` });
  const merchant = (path: string) => `/api/v1/merchant/shops/${shopId}${path}`;
  const stockOf = async (product: FixtureProduct) => (await prisma.client.product.findUniqueOrThrow({ where: { id: product.id } })).stockQuantity;
  const eventsOf = async (orderId: string) => (await prisma.client.orderEvent.findMany({ where: { orderId }, orderBy: { createdAt: "asc" } })).map((event) => event.type);
  const customerOrder = (orderId: string) => request(app.getHttpServer()).get(`/api/v1/orders/${orderId}`).set(auth(customer)).expect(200);

  async function placeOrder(quantity = 1): Promise<{ id: string; reference: string }> {
    const placed = await request(app.getHttpServer())
      .post("/api/v1/orders")
      .set(auth(customer))
      .send({
        storeSlug: SHOP,
        storeName: "x",
        lines: [{ id: products[0].id, productId: products[0].id, name: "x", packagingLabel: "x", quantity, unitPrice: 1, image: { alt: "x" } }],
        slot: validPickupSlot(),
        paymentMethod: "onsite",
      })
      .expect(201);
    return { id: placed.body.data.id, reference: placed.body.data.reference };
  }

  /** Moves the order's acceptance deadline into the past, as if nobody answered in time. */
  async function letDeadlinePass(orderId: string): Promise<Date> {
    const deadline = new Date(Date.now() - 60_000);
    await prisma.client.order.update({ where: { id: orderId }, data: { acceptanceDeadlineAt: deadline } });
    return new Date();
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
      products: [{ slug: "mangue", price: 2, stockQuantity: 50 }],
    }));
  });

  afterAll(async () => {
    await deleteTestShop(prisma, SHOP);
    await deleteTestUsers(prisma, Object.values(emails));
    await app.close();
  });

  it("puts a new order in the shop's 'à accepter' queue, with a deadline the shop is told about", async () => {
    const order = await placeOrder();

    const view = await customerOrder(order.id);
    expect(view.body.data).toMatchObject({ status: "PREPARING", acceptedAtIso: null, canCancel: true, acceptanceExpired: false });
    expect(view.body.data.acceptanceDeadlineIso).not.toBeNull();

    const board = await request(app.getHttpServer()).get(merchant(`/orders/${order.id}`)).set(auth(owner)).expect(200);
    expect(board.body.data).toMatchObject({ status: "a-accepter", acceptanceDeadlineIso: view.body.data.acceptanceDeadlineIso });

    const toAccept = await request(app.getHttpServer()).get(merchant("/orders?etat=a-accepter&limit=50")).set(auth(owner)).expect(200);
    expect(toAccept.body.data.orders.map((row: { id: string }) => row.id)).toContain(order.id);
    const stats = await request(app.getHttpServer()).get(merchant("/stats")).set(auth(owner)).expect(200);
    expect(stats.body.data.toAcceptCount).toBeGreaterThanOrEqual(1);

    expect(orderNotices).toContainEqual({ to: emails.owner, subject: `Nouvelle commande ${order.reference}` });
  });

  it("accepts an order once: the customer is told and can no longer cancel it", async () => {
    const order = await placeOrder();
    const notificationsBefore = await prisma.client.notification.count({ where: { userId: customer.userId } });

    const accepted = await request(app.getHttpServer()).patch(merchant(`/orders/${order.id}`)).set(auth(owner)).send({ status: "a-preparer" }).expect(200);
    expect(accepted.body.data).toMatchObject({ status: "a-preparer", acceptanceDeadlineIso: null });
    await request(app.getHttpServer()).patch(merchant(`/orders/${order.id}`)).set(auth(owner)).send({ status: "a-preparer" }).expect(409);

    const view = await customerOrder(order.id);
    expect(view.body.data).toMatchObject({ canCancel: false, acceptanceDeadlineIso: null });
    expect(view.body.data.acceptedAtIso).not.toBeNull();
    await request(app.getHttpServer()).post(`/api/v1/orders/${order.id}/cancel`).set(auth(customer)).expect(409);

    expect(await eventsOf(order.id)).toEqual(["PLACED", "ACCEPTED"]);
    expect(await prisma.client.notification.count({ where: { userId: customer.userId } })).toBe(notificationsBefore + 1);
    expect(orderNotices).toContainEqual({ to: emails.customer, subject: `Shop ${SHOP} a accepté votre commande ${order.reference}` });
  });

  it("accepts a new order the shop starts preparing straight away", async () => {
    const order = await placeOrder();
    const started = await request(app.getHttpServer()).patch(merchant(`/orders/${order.id}`)).set(auth(owner)).send({ status: "en-preparation" }).expect(200);
    expect(started.body.data.status).toBe("en-preparation");
    expect(await eventsOf(order.id)).toEqual(["PLACED", "ACCEPTED", "PREPARATION_STARTED"]);
    expect((await customerOrder(order.id)).body.data.acceptedAtIso).not.toBeNull();
  });

  it("lets the shop refuse an order without accepting it", async () => {
    const order = await placeOrder();
    await request(app.getHttpServer()).patch(merchant(`/orders/${order.id}`)).set(auth(owner)).send({ status: "refuse", refusalReasonId: "rupture-stock" }).expect(200);
    expect(await eventsOf(order.id)).toEqual(["PLACED", "REFUSED"]);
    expect((await customerOrder(order.id)).body.data).toMatchObject({ status: "CANCELLED", cancelledBy: "MERCHANT", acceptedAtIso: null, acceptanceExpired: false });
  });

  it("cancels an order nobody accepted in time, puts the stock back and tells the customer and the shop — once", async () => {
    const before = await stockOf(products[0]);
    const order = await placeOrder(3);
    expect(await stockOf(products[0])).toBe(before - 3);
    const notificationsBefore = await prisma.client.notification.count({ where: { userId: customer.userId } });
    const now = await letDeadlinePass(order.id);

    expect(await lifecycle.expireUnaccepted(now, { shopId })).toBe(1);
    expect(await lifecycle.expireUnaccepted(now, { shopId })).toBe(0);

    expect(await stockOf(products[0])).toBe(before);
    expect(await eventsOf(order.id)).toEqual(["PLACED", "ACCEPTANCE_EXPIRED"]);
    const view = await customerOrder(order.id);
    expect(view.body.data).toMatchObject({ status: "CANCELLED", cancelledBy: "SYSTEM", acceptanceExpired: true, canCancel: false });
    expect(await prisma.client.notification.count({ where: { userId: customer.userId } })).toBe(notificationsBefore + 1);
    expect(orderNotices.filter((mail) => mail.to === emails.customer && mail.subject === `Votre commande ${order.reference} n'a pas pu être confirmée`)).toHaveLength(1);
    expect(orderNotices.filter((mail) => mail.to === emails.owner && mail.subject === `Commande ${order.reference} annulée : pas acceptée à temps`)).toHaveLength(1);

    const board = await request(app.getHttpServer()).get(merchant(`/orders/${order.id}`)).set(auth(owner)).expect(200);
    expect(board.body.data).toMatchObject({ status: "refuse", cancelledBy: "SYSTEM", acceptanceExpired: true });

    // Too late to accept it now.
    await request(app.getHttpServer()).patch(merchant(`/orders/${order.id}`)).set(auth(owner)).send({ status: "a-preparer" }).expect(409);
  });

  it("never cancels an order the shop accepted, even past its original deadline", async () => {
    const accepted = await placeOrder();
    const started = await placeOrder();
    await request(app.getHttpServer()).patch(merchant(`/orders/${accepted.id}`)).set(auth(owner)).send({ status: "a-preparer" }).expect(200);
    await request(app.getHttpServer()).patch(merchant(`/orders/${started.id}`)).set(auth(owner)).send({ status: "en-preparation" }).expect(200);
    await letDeadlinePass(accepted.id);
    const now = await letDeadlinePass(started.id);

    expect(await lifecycle.expireUnaccepted(now, { shopId })).toBe(0);
    expect((await customerOrder(accepted.id)).body.data.status).toBe("PREPARING");
    expect((await customerOrder(started.id)).body.data.status).toBe("PREPARING");
  });

  it("tells the open back-office that an order was cancelled for lack of acceptance", async () => {
    const since = new Date(Date.now() - 1_000).toISOString();
    const order = await placeOrder();
    await lifecycle.expireUnaccepted(await letDeadlinePass(order.id), { shopId });

    const activity = await request(app.getHttpServer()).get(merchant(`/activity?since=${encodeURIComponent(since)}`)).set(auth(owner)).expect(200);
    const types = activity.body.data.events.filter((event: { orderId: string }) => event.orderId === order.id).map((event: { type: string }) => event.type);
    expect(types).toEqual(["NEW_ORDER", "ACCEPTANCE_EXPIRED"]);
  });

  it("alerts the shop a second time shortly before the deadline — once, and only for orders still waiting", async () => {
    const waiting = await placeOrder();
    const accepted = await placeOrder();
    const later = await placeOrder();
    await request(app.getHttpServer()).patch(merchant(`/orders/${accepted.id}`)).set(auth(owner)).send({ status: "a-preparer" }).expect(200);
    const now = new Date();
    const inThreeMinutes = new Date(now.getTime() + 3 * 60_000);
    await prisma.client.order.updateMany({ where: { id: { in: [waiting.id, accepted.id] } }, data: { acceptanceDeadlineAt: inThreeMinutes } });
    await prisma.client.order.update({ where: { id: later.id }, data: { acceptanceDeadlineAt: new Date(now.getTime() + 12 * 60_000) } });
    const reminderOf = (reference: string) => orderNotices.filter((mail) => mail.to === emails.owner && mail.subject === `Rappel : commande ${reference} toujours à accepter`);

    await lifecycle.remindUnaccepted(now, { shopId });
    await lifecycle.remindUnaccepted(now, { shopId });

    expect(reminderOf(waiting.reference)).toHaveLength(1);
    expect(reminderOf(accepted.reference)).toHaveLength(0);
    expect(reminderOf(later.reference)).toHaveLength(0);
    const remindedAt = async (orderId: string) => (await prisma.client.order.findUniqueOrThrow({ where: { id: orderId } })).acceptanceRemindedAt;
    expect(await remindedAt(waiting.id)).not.toBeNull();
    expect(await remindedAt(later.id)).toBeNull();
    // A reminder changes nothing for the customer: the order still waits for the shop.
    expect((await customerOrder(waiting.id)).body.data).toMatchObject({ status: "PREPARING", acceptedAtIso: null, canCancel: true });
  });

  it("sends a test alert to the member who asks, and only to them", async () => {
    const before = orderNotices.length;
    const sent = await request(app.getHttpServer()).post(merchant("/alerts/test")).set(auth(owner)).expect(200);
    expect(sent.body.data).toEqual({ email: emails.owner, emailSent: true, pushDevices: 0, pushDelivered: 0 });
    expect(orderNotices.slice(before)).toEqual([{ to: emails.owner, subject: "Alerte test — Shop e2e-acceptance-shop" }]);

    // Not a member of this shop: the shop is not even revealed.
    await request(app.getHttpServer()).post(merchant("/alerts/test")).set(auth(customer)).expect(404);
    expect(orderNotices).toHaveLength(before + 1);
  });
});
