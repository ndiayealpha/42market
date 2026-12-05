import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import Stripe from "stripe";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { OrderLifecycleService } from "../src/orders/order-lifecycle.js";
import { PaymentsService } from "../src/payments/payments.service.js";
import { type CheckoutSessionInput, PaymentGateway, type PaymentWebhookEvent, parseStripeWebhook } from "../src/payments/payment-gateway.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { createTestShop, deleteTestShop, deleteTestUsers, type FixtureProduct, validPickupSlot } from "./helpers/shop-fixture.js";

const SHOP = "e2e-payments-shop";
const WEBHOOK_SECRET = "whsec_test_e2e_payments";

/** Stripe never called: every provider call is recorded; signatures are still checked for real (offline). */
class FakeGateway extends PaymentGateway {
  enabled = true;
  sessions: CheckoutSessionInput[] = [];
  captures: Array<{ paymentIntentId: string; amountCents: number }> = [];
  cancels: string[] = [];
  expiredSessions: string[] = [];
  failCapture = false;
  failCheckout = false;
  isEnabled() {
    return this.enabled;
  }
  async createCheckoutSession(input: CheckoutSessionInput) {
    if (this.failCheckout) throw new Error("Stripe is down");
    this.sessions.push(input);
    return { id: `cs_test_${input.orderId}`, url: `https://checkout.stripe.test/${input.orderId}` };
  }
  async getOpenCheckoutUrl(sessionId: string) {
    return this.expiredSessions.includes(sessionId) ? null : `https://checkout.stripe.test/${sessionId}`;
  }
  async expireCheckoutSession(sessionId: string) {
    this.expiredSessions.push(sessionId);
  }
  async isAuthorized() {
    return true;
  }
  async capture(paymentIntentId: string, amountCents: number) {
    if (this.failCapture) throw new Error("card declined");
    this.captures.push({ paymentIntentId, amountCents });
  }
  async cancel(paymentIntentId: string) {
    this.cancels.push(paymentIntentId);
  }
  constructWebhookEvent(rawBody: Buffer, signature: string): PaymentWebhookEvent {
    return parseStripeWebhook(rawBody, signature, WEBHOOK_SECRET);
  }
}

describe("Card payments (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let lifecycle: OrderLifecycleService;
  let payments: PaymentsService;
  const gateway = new FakeGateway();
  const sentEmails: SentEmail[] = [];
  const shopEmails: Array<{ to: string; subject: string }> = [];
  const emails = { owner: "e2e-payments-owner@example.com", customer: "e2e-payments-customer@example.com" };
  let owner: { userId: string; accessToken: string };
  let customer: { userId: string; accessToken: string };
  let shopId: string;
  let products: FixtureProduct[];

  const auth = (user: { accessToken: string }) => ({ Authorization: `Bearer ${user.accessToken}` });
  const merchant = (path: string) => `/api/v1/merchant/shops/${shopId}${path}`;
  const stockOf = async (product: FixtureProduct) => (await prisma.client.product.findUniqueOrThrow({ where: { id: product.id } })).stockQuantity;
  let eventCounter = 0;

  function placeCardOrder(lines: Array<{ product: FixtureProduct; quantity: number }>, slot: unknown = validPickupSlot()) {
    return request(app.getHttpServer())
      .post("/api/v1/orders")
      .set(auth(customer))
      .send({
        storeSlug: SHOP,
        storeName: "x",
        lines: lines.map(({ product, quantity }) => ({ id: product.id, productId: product.id, name: "x", packagingLabel: "x", quantity, unitPrice: 1, image: { alt: "x" } })),
        slot,
        paymentMethod: "online",
      });
  }

  function webhook(type: string, object: Record<string, unknown>, id = `evt_test_${++eventCounter}`) {
    const payload = JSON.stringify({ id, object: "event", type, data: { object } });
    const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET });
    return request(app.getHttpServer()).post("/api/v1/payments/stripe/webhook").set("Content-Type", "application/json").set("Stripe-Signature", signature).send(payload);
  }

  async function authorize(orderId: string, paymentIntentId = `pi_${orderId}`) {
    await webhook("checkout.session.completed", { id: `cs_test_${orderId}`, object: "checkout.session", metadata: { orderId }, payment_intent: paymentIntentId }).expect(200);
  }

  async function markReady(orderId: string) {
    const board = await request(app.getHttpServer()).get(merchant(`/orders/${orderId}`)).set(auth(owner)).expect(200);
    for (const item of board.body.data.items) {
      if (item.isAvailable) await request(app.getHttpServer()).patch(merchant(`/orders/${orderId}/items/${item.id}`)).set(auth(owner)).send({ isPacked: true }).expect(200);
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
        shopEmails.push({ to, subject });
        return true;
      },
    };
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailerService)
      .useValue(mailerMock)
      .overrideProvider(PaymentGateway)
      .useValue(gateway)
      .compile();
    app = moduleFixture.createNestApplication({ rawBody: true });
    await app.init();
    prisma = moduleFixture.get(PrismaService);
    lifecycle = moduleFixture.get(OrderLifecycleService);
    payments = moduleFixture.get(PaymentsService);

    await deleteTestShop(prisma, SHOP);
    await deleteTestUsers(prisma, Object.values(emails));
    owner = await registerAndLogin(app, sentEmails, { email: emails.owner, firstName: "Awa" });
    customer = await registerAndLogin(app, sentEmails, { email: emails.customer, firstName: "Jane", lastName: "Doe" });
    ({ shopId, products } = await createTestShop(prisma, {
      slug: SHOP,
      members: [{ userId: owner.userId, role: "OWNER" }],
      products: [
        { slug: "mangue", price: 2, stockQuantity: 100 },
        { slug: "papaye", price: 3.5, stockQuantity: 100 },
      ],
    }));
  });

  afterAll(async () => {
    await deleteTestShop(prisma, SHOP);
    await deleteTestUsers(prisma, Object.values(emails));
    await app.close();
  });

  it("says whether card payment is on (public)", async () => {
    const on = await request(app.getHttpServer()).get("/api/v1/payments/config").expect(200);
    expect(on.body.data).toEqual({ cardPaymentEnabled: true });
    gateway.enabled = false;
    try {
      const off = await request(app.getHttpServer()).get("/api/v1/payments/config").expect(200);
      expect(off.body.data).toEqual({ cardPaymentEnabled: false });
      const refused = await placeCardOrder([{ product: products[0], quantity: 1 }]);
      expect(refused.status).toBe(400);
      expect(refused.body.code).toBe("PAYMENT_METHOD_UNAVAILABLE");
    } finally {
      gateway.enabled = true;
    }
  });

  it("holds the card for the order total; the shop only sees the order once the card is authorized", async () => {
    const before = await stockOf(products[0]);
    const placed = await placeCardOrder([{ product: products[0], quantity: 2 }, { product: products[1], quantity: 1 }]).expect(201);
    const orderId: string = placed.body.data.id;
    expect(placed.body.data).toMatchObject({ status: "AWAITING_PAYMENT", paymentMethod: "ONLINE", paymentStatus: "PENDING", authorizedAmount: 7.5, checkoutUrl: `https://checkout.stripe.test/${orderId}` });
    expect(gateway.sessions.at(-1)).toMatchObject({ orderId, amountCents: 750, customerEmail: emails.customer });
    expect(await stockOf(products[0])).toBe(before - 2);

    // Invisible to the shop, and the shop isn't e-mailed yet.
    await request(app.getHttpServer()).get(merchant(`/orders/${orderId}`)).set(auth(owner)).expect(404);
    const list = await request(app.getHttpServer()).get(merchant("/orders")).set(auth(owner)).expect(200);
    expect(list.body.data.orders.some((order: { id: string }) => order.id === orderId)).toBe(false);
    expect(shopEmails.filter((mail) => mail.to === emails.owner && mail.subject.includes(placed.body.data.reference))).toHaveLength(0);
    const resume = await request(app.getHttpServer()).post(`/api/v1/orders/${orderId}/payment/resume`).set(auth(customer)).expect(200);
    expect(resume.body.data.checkoutUrl).toContain(`cs_test_${orderId}`);

    await authorize(orderId);
    const view = await request(app.getHttpServer()).get(`/api/v1/orders/${orderId}`).set(auth(customer)).expect(200);
    expect(view.body.data).toMatchObject({ status: "PREPARING", paymentStatus: "AUTHORIZED" });
    const board = await request(app.getHttpServer()).get(merchant(`/orders/${orderId}`)).set(auth(owner)).expect(200);
    expect(board.body.data).toMatchObject({ status: "a-preparer", paymentMethod: "ONLINE", paymentStatus: "AUTHORIZED" });
    expect(shopEmails.filter((mail) => mail.to === emails.owner && mail.subject.includes(`Nouvelle commande ${placed.body.data.reference}`))).toHaveLength(1);
  });

  it("rejects a forged webhook and processes a replayed event once", async () => {
    const forged = await request(app.getHttpServer())
      .post("/api/v1/payments/stripe/webhook")
      .set("Content-Type", "application/json")
      .set("Stripe-Signature", "t=1,v1=deadbeef")
      .send(JSON.stringify({ id: "evt_forged", type: "checkout.session.completed", data: { object: {} } }));
    expect(forged.status).toBe(400);
    expect(forged.body.code).toBe("INVALID_SIGNATURE");

    const placed = await placeCardOrder([{ product: products[0], quantity: 1 }]).expect(201);
    const orderId: string = placed.body.data.id;
    const object = { id: `cs_test_${orderId}`, object: "checkout.session", metadata: { orderId }, payment_intent: `pi_${orderId}` };
    await webhook("checkout.session.completed", object, "evt_replayed_once").expect(200);
    await webhook("checkout.session.completed", object, "evt_replayed_once").expect(200);
    expect(await prisma.client.orderEvent.count({ where: { orderId, type: "PAYMENT_AUTHORIZED" } })).toBe(1);
    expect(await prisma.client.stripeWebhookEvent.count({ where: { id: "evt_replayed_once" } })).toBe(1);
    await prisma.client.stripeWebhookEvent.deleteMany({ where: { id: { startsWith: "evt_" } } });
  });

  it("captures at pickup only what was handed over", async () => {
    const placed = await placeCardOrder([{ product: products[0], quantity: 2 }, { product: products[1], quantity: 1 }]).expect(201);
    const orderId: string = placed.body.data.id;
    await authorize(orderId);
    const board = await request(app.getHttpServer()).patch(merchant(`/orders/${orderId}`)).set(auth(owner)).send({ status: "en-preparation" }).expect(200);
    const papaye = board.body.data.items.find((item: { productId: string }) => item.productId === products[1].id);
    await request(app.getHttpServer()).patch(merchant(`/orders/${orderId}/items/${papaye.id}`)).set(auth(owner)).send({ isAvailable: false }).expect(200);
    await markReady(orderId);
    const { pin } = await prisma.client.order.findUniqueOrThrow({ where: { id: orderId } });
    await request(app.getHttpServer()).patch(merchant(`/orders/${orderId}`)).set(auth(owner)).send({ status: "termine", pin }).expect(200);

    expect(gateway.captures.at(-1)).toEqual({ paymentIntentId: `pi_${orderId}`, amountCents: 400 });
    const view = await request(app.getHttpServer()).get(`/api/v1/orders/${orderId}`).set(auth(customer)).expect(200);
    expect(view.body.data).toMatchObject({ status: "COMPLETED", isPaid: true, paymentStatus: "CAPTURED", authorizedAmount: 7.5, capturedAmount: 4 });
  });

  it("releases the hold when the shop refuses, the customer cancels, or the order expires", async () => {
    const refused = (await placeCardOrder([{ product: products[0], quantity: 1 }]).expect(201)).body.data.id as string;
    await authorize(refused);
    await request(app.getHttpServer()).patch(merchant(`/orders/${refused}`)).set(auth(owner)).send({ status: "refuse", refusalReasonId: "rupture-stock" }).expect(200);
    expect(gateway.cancels).toContain(`pi_${refused}`);

    const cancelled = (await placeCardOrder([{ product: products[0], quantity: 1 }]).expect(201)).body.data.id as string;
    await authorize(cancelled);
    await request(app.getHttpServer()).post(`/api/v1/orders/${cancelled}/cancel`).set(auth(customer)).expect(200);
    expect(gateway.cancels).toContain(`pi_${cancelled}`);

    const expired = (await placeCardOrder([{ product: products[0], quantity: 1 }]).expect(201)).body.data.id as string;
    await authorize(expired);
    await prisma.client.order.update({ where: { id: expired }, data: { pickupEndAt: new Date(Date.now() - 25 * 3_600_000) } });
    await lifecycle.expireOverdue(new Date(), { shopId });
    expect(gateway.cancels).toContain(`pi_${expired}`);

    for (const id of [refused, cancelled, expired]) {
      const order = await prisma.client.order.findUniqueOrThrow({ where: { id } });
      expect([id, order.status, order.paymentStatus]).toEqual([id, "CANCELLED", "CANCELLED"]);
    }
    // The customer is told the hold is released — not "the payment happens at pickup".
    const { reference } = await prisma.client.order.findUniqueOrThrow({ where: { id: refused } });
    const notice = await prisma.client.notification.findFirstOrThrow({ where: { userId: customer.userId, type: "order-cancelled", payload: { path: ["orderReference"], equals: reference } } });
    expect((notice.payload as { description: string }).description).toContain("Rien n'a été débité : l'autorisation sur votre carte est annulée.");
  });

  it("cancels an order whose payment page expired or was abandoned, and puts the stock back", async () => {
    const before = await stockOf(products[1]);
    const viaWebhook = (await placeCardOrder([{ product: products[1], quantity: 3 }]).expect(201)).body.data.id as string;
    await webhook("checkout.session.expired", { id: `cs_test_${viaWebhook}`, object: "checkout.session", metadata: { orderId: viaWebhook } }).expect(200);

    const abandoned = (await placeCardOrder([{ product: products[1], quantity: 2 }]).expect(201)).body.data.id as string;
    await prisma.client.order.update({ where: { id: abandoned }, data: { createdAt: new Date(Date.now() - 2 * 3_600_000) } });
    expect(await lifecycle.expireUnpaid(new Date(), { shopId })).toBe(1);

    for (const id of [viaWebhook, abandoned]) {
      const order = await prisma.client.order.findUniqueOrThrow({ where: { id } });
      expect([order.status, order.cancelledBy, order.paymentStatus]).toEqual(["CANCELLED", "SYSTEM", "FAILED"]);
    }
    expect(gateway.expiredSessions).toContain(`cs_test_${abandoned}`);
    expect(await stockOf(products[1])).toBe(before);
    await request(app.getHttpServer()).post(`/api/v1/orders/${abandoned}/payment/resume`).set(auth(customer)).expect(409);
  });

  it("releases a card authorized after the order was already cancelled", async () => {
    const placed = await placeCardOrder([{ product: products[0], quantity: 1 }]).expect(201);
    const orderId: string = placed.body.data.id;
    // The customer paid on Stripe, then cancelled before the webhook arrived.
    await request(app.getHttpServer()).post(`/api/v1/orders/${orderId}/cancel`).set(auth(customer)).expect(200);
    await authorize(orderId, `pi_late_${orderId}`);

    expect(gateway.cancels).toContain(`pi_late_${orderId}`);
    const order = await prisma.client.order.findUniqueOrThrow({ where: { id: orderId } });
    expect([order.status, order.paymentStatus, order.stripePaymentIntentId]).toEqual(["CANCELLED", "CANCELLED", `pi_late_${orderId}`]);
    // Never shown to the shop: neither "new order" nor "cancelled" e-mail.
    expect(shopEmails.filter((mail) => mail.to === emails.owner && mail.subject.includes(placed.body.data.reference))).toHaveLength(0);
  });

  it("releases the hold from the order's current payment state, not the caller's stale copy", async () => {
    const orderId: string = (await placeCardOrder([{ product: products[0], quantity: 1 }]).expect(201)).body.data.id;
    const stale = await prisma.client.order.findUniqueOrThrow({ where: { id: orderId } }); // PENDING
    await authorize(orderId); // the webhook lands in between
    await payments.releaseHold(stale);
    expect(gateway.cancels).toContain(`pi_${orderId}`);
  });

  it("undoes the handover when the card can't be charged, and charges on the next try", async () => {
    const orderId: string = (await placeCardOrder([{ product: products[0], quantity: 1 }]).expect(201)).body.data.id;
    await authorize(orderId);
    await markReady(orderId);
    const { pin } = await prisma.client.order.findUniqueOrThrow({ where: { id: orderId } });

    gateway.failCapture = true;
    try {
      const failed = await request(app.getHttpServer()).patch(merchant(`/orders/${orderId}`)).set(auth(owner)).send({ status: "termine", pin });
      expect(failed.status).toBe(409);
      expect(failed.body.code).toBe("PAYMENT_CAPTURE_FAILED");
    } finally {
      gateway.failCapture = false;
    }
    const afterFailure = await prisma.client.order.findUniqueOrThrow({ where: { id: orderId } });
    expect([afterFailure.status, afterFailure.isPaid, afterFailure.paymentStatus]).toEqual(["READY", false, "AUTHORIZED"]);
    expect(await prisma.client.orderEvent.count({ where: { orderId, type: "COMPLETED" } })).toBe(0);

    await request(app.getHttpServer()).patch(merchant(`/orders/${orderId}`)).set(auth(owner)).send({ status: "termine", pin }).expect(200);
    const done = await prisma.client.order.findUniqueOrThrow({ where: { id: orderId } });
    expect([done.status, done.isPaid, done.paymentStatus, done.capturedAmountCents]).toEqual(["COMPLETED", true, "CAPTURED", 200]);
    expect(await prisma.client.orderEvent.count({ where: { orderId, type: { in: ["COMPLETED", "PAYMENT_CAPTURED"] } } })).toBe(2);
  });

  it("keeps the customer's cart when the payment page can't be opened", async () => {
    const lines = [{ id: products[0].id, productId: products[0].id, name: "Mangue", quantity: 1 }];
    await prisma.client.cart.upsert({
      where: { userId: customer.userId },
      create: { id: `cart-${customer.userId}`, userId: customer.userId, storeSlug: SHOP, storeName: "Shop", lines },
      update: { storeSlug: SHOP, storeName: "Shop", lines },
    });
    gateway.failCheckout = true;
    try {
      const failed = await placeCardOrder([{ product: products[0], quantity: 1 }]);
      expect(failed.status).toBe(502);
      expect(failed.body.code).toBe("PAYMENT_PROVIDER_ERROR");
    } finally {
      gateway.failCheckout = false;
    }
    const cart = await prisma.client.cart.findUniqueOrThrow({ where: { userId: customer.userId } });
    expect(cart.lines).toEqual(lines);

    await placeCardOrder([{ product: products[0], quantity: 1 }]).expect(201);
    expect((await prisma.client.cart.findUniqueOrThrow({ where: { userId: customer.userId } })).lines).toEqual([]);
  });

  it("refuses card payment for a pickup more than 6 days ahead", async () => {
    const day = new Date(Date.now() + 8 * 86_400_000);
    const start = new Date(`${day.toISOString().slice(0, 10)}T09:00:00.000Z`);
    const tooFar = await placeCardOrder([{ product: products[0], quantity: 1 }], { kind: "window", startIso: start.toISOString(), endIso: new Date(start.getTime() + 3_600_000).toISOString() });
    expect(tooFar.status).toBe(400);
    expect(tooFar.body.code).toBe("ONLINE_PAYMENT_TOO_FAR");
  });
});
