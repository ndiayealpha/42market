import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import Stripe from "stripe";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { OrderLifecycleService } from "../src/orders/order-lifecycle.js";
import { PaymentsService } from "../src/payments/payments.service.js";
import { type CheckoutSessionInput, type ConnectedAccountInput, type ConnectedAccountSnapshot, PaymentGateway, type PaymentWebhookEvent, parseStripeWebhook } from "../src/payments/payment-gateway.js";
import { PlatformRulesService } from "../src/platform/platform-rules.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { createTestShop, deleteTestShop, deleteTestUsers, type FixtureProduct, validPickupSlot } from "./helpers/shop-fixture.js";

const SHOP = "e2e-payments-shop";
const OTHER_SHOP = "e2e-payments-shop-b";
const WEBHOOK_SECRET = "whsec_test_e2e_payments";
/** The Connect endpoint's own secret: events from connected accounts (direct charges, account.updated). */
const CONNECT_WEBHOOK_SECRET = "whsec_test_e2e_connect";

/** Stripe's view of a shop account, per scenario. */
const ACCOUNT_STATES = {
  onboarding: snapshot({ detailsSubmitted: false, currentlyDue: ["business_type", "external_account", "representative.dob.day"] }),
  restricted: snapshot({
    detailsSubmitted: true,
    pastDue: [
      "business_type",
      "business_profile.mcc",
      "business_profile.product_description",
      "business_profile.support_phone",
      "business_profile.url",
      "representative.address.city",
      "representative.dob.day",
      "representative.dob.month",
      "representative.email",
      "representative.first_name",
      "representative.phone",
    ],
    disabledReason: "requirements.past_due",
  }),
  pending: snapshot({ detailsSubmitted: true, pendingVerification: ["representative.verification.document"], cardPayments: "pending" }),
  enabled: snapshot({ detailsSubmitted: true, cardPayments: "active", transfers: "active", chargesEnabled: true, payoutsEnabled: true }),
} satisfies Record<string, ConnectedAccountSnapshot>;

function snapshot(partial: {
  detailsSubmitted: boolean;
  currentlyDue?: string[];
  pastDue?: string[];
  pendingVerification?: string[];
  disabledReason?: string;
  cardPayments?: ConnectedAccountSnapshot["capabilities"]["cardPayments"];
  transfers?: ConnectedAccountSnapshot["capabilities"]["transfers"];
  chargesEnabled?: boolean;
  payoutsEnabled?: boolean;
}): ConnectedAccountSnapshot {
  return {
    detailsSubmitted: partial.detailsSubmitted,
    chargesEnabled: partial.chargesEnabled ?? false,
    payoutsEnabled: partial.payoutsEnabled ?? false,
    capabilities: { cardPayments: partial.cardPayments ?? "inactive", transfers: partial.transfers ?? "inactive" },
    requirements: { currentlyDue: partial.currentlyDue ?? partial.pastDue ?? [], pastDue: partial.pastDue ?? [], pendingVerification: partial.pendingVerification ?? [], eventuallyDue: [] },
    disabledReason: partial.disabledReason ?? null,
  };
}

/** Stripe never called: every provider call is recorded; signatures are still checked for real (offline). */
class FakeGateway extends PaymentGateway {
  enabled = true;
  sessions: CheckoutSessionInput[] = [];
  captures: Array<{ paymentIntentId: string; accountId: string | null; amountCents: number; applicationFeeCents: number | null }> = [];
  cancels: string[] = [];
  expiredSessions: string[] = [];
  failCapture = false;
  failCheckout = false;
  /** Accounts opened, onboarding links issued, and what Stripe currently says about each account. */
  accounts: ConnectedAccountInput[] = [];
  onboardingLinks: string[] = [];
  accountStates = new Map<string, ConnectedAccountSnapshot>();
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
  /** Pages the customer paid on (session id → payment), as Stripe would report them. */
  completedSessions = new Map<string, string>();
  async getCompletedCheckoutPayment(sessionId: string) {
    return this.completedSessions.get(sessionId) ?? null;
  }
  async expireCheckoutSession(sessionId: string) {
    this.expiredSessions.push(sessionId);
  }
  async isAuthorized() {
    return true;
  }
  async capture(paymentIntentId: string, accountId: string | null, amountCents: number, applicationFeeCents: number | null) {
    if (this.failCapture) throw new Error("card declined");
    this.captures.push({ paymentIntentId, accountId, amountCents, applicationFeeCents });
  }
  async cancel(paymentIntentId: string) {
    this.cancels.push(paymentIntentId);
  }
  async createConnectedAccount(input: ConnectedAccountInput) {
    this.accounts.push(input);
    const id = `acct_${input.shopId}`;
    if (!this.accountStates.has(id)) this.accountStates.set(id, ACCOUNT_STATES.onboarding);
    return id;
  }
  async createOnboardingLink(accountId: string, urls: { refreshUrl: string; returnUrl: string }) {
    this.onboardingLinks.push(accountId);
    return `https://connect.stripe.test/setup/${accountId}/${this.onboardingLinks.length}?return=${encodeURIComponent(urls.returnUrl)}`;
  }
  async getConnectedAccount(accountId: string) {
    const state = this.accountStates.get(accountId);
    if (!state) throw new Error(`No such account: ${accountId}`);
    return state;
  }
  constructWebhookEvent(rawBody: Buffer, signature: string): PaymentWebhookEvent {
    return parseStripeWebhook(rawBody, signature, [WEBHOOK_SECRET, CONNECT_WEBHOOK_SECRET]);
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

  function webhook(type: string, object: Record<string, unknown>, id = `evt_test_${++eventCounter}`, secret = WEBHOOK_SECRET) {
    const payload = JSON.stringify({ id, object: "event", type, data: { object } });
    const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret });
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
    // The shop has finished its Stripe onboarding: card orders are paid to its account.
    await prisma.client.shop.update({ where: { id: shopId }, data: { stripeAccountId: `acct_${shopId}`, stripeAccountStatus: "ENABLED" } });
    gateway.accountStates.set(`acct_${shopId}`, ACCOUNT_STATES.enabled);
  });

  afterAll(async () => {
    await deleteTestShop(prisma, SHOP);
    await deleteTestShop(prisma, OTHER_SHOP);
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
    expect(gateway.sessions.at(-1)).toMatchObject({ orderId, amountCents: 750, customerEmail: emails.customer, accountId: `acct_${shopId}` });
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
    // Its acceptance clock starts at authorization: the shop now has to accept it.
    expect(board.body.data).toMatchObject({ status: "a-accepter", paymentMethod: "ONLINE", paymentStatus: "AUTHORIZED" });
    expect(board.body.data.acceptanceDeadlineIso).not.toBeNull();
    expect(shopEmails.filter((mail) => mail.to === emails.owner && mail.subject.includes(`Nouvelle commande ${placed.body.data.reference}`))).toHaveLength(1);
  });

  it("confirms a paid order when the customer is back from the payment page, without waiting for the webhook", async () => {
    const placed = await placeCardOrder([{ product: products[0], quantity: 1 }]).expect(201);
    const orderId: string = placed.body.data.id;
    const sync = () => request(app.getHttpServer()).post(`/api/v1/orders/${orderId}/payment/sync`);

    // Not paid yet (back via "cancel", or the URL typed by hand): nothing changes.
    const unpaid = await sync().set(auth(customer)).expect(200);
    expect(unpaid.body.data).toMatchObject({ status: "AWAITING_PAYMENT", paymentStatus: "PENDING" });

    gateway.completedSessions.set(`cs_test_${orderId}`, `pi_${orderId}`);
    // Only the order's own customer.
    await sync().set(auth(owner)).expect(404);
    const paid = await sync().set(auth(customer)).expect(200);
    expect(paid.body.data).toMatchObject({ status: "PREPARING", paymentStatus: "AUTHORIZED" });
    await request(app.getHttpServer()).get(merchant(`/orders/${orderId}`)).set(auth(owner)).expect(200);

    // The webhook arriving afterwards (and a second return) changes nothing: the shop is told once.
    await authorize(orderId);
    await sync().set(auth(customer)).expect(200);
    expect(shopEmails.filter((mail) => mail.subject.includes(`Nouvelle commande ${placed.body.data.reference}`))).toHaveLength(1);
    expect(gateway.cancels).not.toContain(`pi_${orderId}`);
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

  it("keeps the commission rate the order was placed with, whatever the team changes later", async () => {
    const original = await prisma.client.platformSettings.findUnique({ where: { id: "platform" } });
    const rules = app.get(PlatformRulesService);
    try {
      const placed = await placeCardOrder([{ product: products[0], quantity: 2 }]).expect(201);
      const orderId: string = placed.body.data.id;
      expect((await prisma.client.order.findUniqueOrThrow({ where: { id: orderId } })).platformFeePercent).toBe(original?.commissionPercent ?? 1);
      // The team raises the commission after the order was placed.
      await prisma.client.platformSettings.upsert({ where: { id: "platform" }, create: { id: "platform", commissionPercent: 10 }, update: { commissionPercent: 10 } });
      rules.clearCache();
      await authorize(orderId);
      await request(app.getHttpServer()).patch(merchant(`/orders/${orderId}`)).set(auth(owner)).send({ status: "en-preparation" }).expect(200);
      await markReady(orderId);
      const { pin } = await prisma.client.order.findUniqueOrThrow({ where: { id: orderId } });
      await request(app.getHttpServer()).patch(merchant(`/orders/${orderId}`)).set(auth(owner)).send({ status: "termine", pin }).expect(200);
      expect(gateway.captures.at(-1)).toMatchObject({ paymentIntentId: `pi_${orderId}`, amountCents: 400, applicationFeeCents: 4 });

      // A new order follows the new rate.
      const next = await placeCardOrder([{ product: products[0], quantity: 1 }]).expect(201);
      expect((await prisma.client.order.findUniqueOrThrow({ where: { id: next.body.data.id } })).platformFeePercent).toBe(10);
    } finally {
      if (original) await prisma.client.platformSettings.update({ where: { id: "platform" }, data: { ...original } });
      else await prisma.client.platformSettings.deleteMany({ where: { id: "platform" } });
      rules.clearCache();
    }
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

    // 1 % commission on what was actually charged; the rest goes to the shop's account.
    expect(gateway.captures.at(-1)).toEqual({ paymentIntentId: `pi_${orderId}`, accountId: `acct_${shopId}`, amountCents: 400, applicationFeeCents: 4 });
    expect((await prisma.client.order.findUniqueOrThrow({ where: { id: orderId } })).platformFeeCents).toBe(4);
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
    expect([done.status, done.isPaid, done.paymentStatus, done.capturedAmountCents, done.platformFeeCents]).toEqual(["COMPLETED", true, "CAPTURED", 200, 2]);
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

  it("charges a card order paid before Connect on the platform account, without commission", async () => {
    const orderId: string = (await placeCardOrder([{ product: products[0], quantity: 1 }]).expect(201)).body.data.id;
    await authorize(orderId);
    await prisma.client.order.update({ where: { id: orderId }, data: { stripeAccountId: null } });
    await markReady(orderId);
    const { pin } = await prisma.client.order.findUniqueOrThrow({ where: { id: orderId } });
    await request(app.getHttpServer()).patch(merchant(`/orders/${orderId}`)).set(auth(owner)).send({ status: "termine", pin }).expect(200);
    expect(gateway.captures.at(-1)).toEqual({ paymentIntentId: `pi_${orderId}`, accountId: null, amountCents: 200, applicationFeeCents: null });
  });

  it("refuses card payment when the shop's Stripe account can't take payments, re-checked at checkout", async () => {
    const config = async (slug: string) => (await request(app.getHttpServer()).get(`/api/v1/payments/config?shop=${slug}`).expect(200)).body.data;
    expect(await config(SHOP)).toEqual({ cardPaymentEnabled: true });

    // Stripe paused the account (missing information past due): the stored status says ENABLED, Stripe doesn't.
    gateway.accountStates.set(`acct_${shopId}`, ACCOUNT_STATES.restricted);
    try {
      const sessionsBefore = gateway.sessions.length;
      const refused = await placeCardOrder([{ product: products[0], quantity: 1 }]);
      expect(refused.status).toBe(400);
      expect(refused.body.code).toBe("SHOP_CARD_PAYMENT_UNAVAILABLE");
      expect(gateway.sessions.length).toBe(sessionsBefore);
      // The live check stored what Stripe said: the checkout page stops offering the card.
      expect((await prisma.client.shop.findUniqueOrThrow({ where: { id: shopId } })).stripeAccountStatus).toBe("RESTRICTED");
      expect(await config(SHOP)).toEqual({ cardPaymentEnabled: false });
    } finally {
      gateway.accountStates.set(`acct_${shopId}`, ACCOUNT_STATES.enabled);
      await prisma.client.shop.update({ where: { id: shopId }, data: { stripeAccountStatus: "ENABLED" } });
    }
  });

  describe("Stripe Connect onboarding", () => {
    let otherShopId: string;
    const other = (path: string) => `/api/v1/merchant/shops/${otherShopId}${path}`;
    const payouts = async (user = owner) => (await request(app.getHttpServer()).get(other("/payouts")).set(auth(user)).expect(200)).body.data;

    beforeAll(async () => {
      ({ shopId: otherShopId } = await createTestShop(prisma, {
        slug: OTHER_SHOP,
        members: [
          { userId: owner.userId, role: "OWNER" },
          { userId: customer.userId, role: "MEMBER" },
        ],
        products: [{ slug: "goyave", price: 1, stockQuantity: 10 }],
      }));
    });

    it("starts NOT_CONNECTED, with card payment off for the shop", async () => {
      expect(await payouts()).toMatchObject({ cardPaymentEnabled: true, status: "NOT_CONNECTED", commissionPercent: 1, canManage: true, capabilities: null });
      expect((await request(app.getHttpServer()).get(`/api/v1/payments/config?shop=${OTHER_SHOP}`).expect(200)).body.data).toEqual({ cardPaymentEnabled: false });
    });

    it("lets only the owner open the account; team members see the status; strangers see nothing", async () => {
      expect((await payouts(customer)).canManage).toBe(false);
      await request(app.getHttpServer()).post(other("/payouts/onboarding-link")).set(auth(customer)).expect(403);
      // A member of another shop can't reach this one's account (nor its existence).
      await request(app.getHttpServer()).get(merchant("/payouts")).set(auth(customer)).expect(404);
      await request(app.getHttpServer()).post(merchant("/payouts/onboarding-link")).set(auth(customer)).expect(404);
      await request(app.getHttpServer()).post(merchant("/payouts/sync")).set(auth(customer)).expect(404);
      expect(gateway.accounts.some((account) => account.shopId === otherShopId)).toBe(false);
    });

    it("opens exactly one Stripe account per shop, even on concurrent clicks, and issues a fresh link each time", async () => {
      const [first, second] = await Promise.all([
        request(app.getHttpServer()).post(other("/payouts/onboarding-link")).set(auth(owner)),
        request(app.getHttpServer()).post(other("/payouts/onboarding-link")).set(auth(owner)),
      ]);
      expect([first.status, second.status]).toEqual([200, 200]);
      const shop = await prisma.client.shop.findUniqueOrThrow({ where: { id: otherShopId } });
      expect(shop.stripeAccountId).toBe(`acct_${otherShopId}`);
      expect(shop.stripeAccountStatus).toBe("ONBOARDING_REQUIRED");
      // Owner's e-mail as Stripe contact; the request is idempotent per shop on Stripe's side.
      expect(new Set(gateway.accounts.filter((account) => account.shopId === otherShopId).map((account) => account.contactEmail))).toEqual(new Set([emails.owner]));
      expect(first.body.data.url).not.toBe(second.body.data.url);

      // Resuming an interrupted onboarding: same account, a new single-use link.
      const accountsBefore = gateway.accounts.length;
      const resumed = await request(app.getHttpServer()).post(other("/payouts/onboarding-link")).set(auth(owner)).expect(200);
      expect(resumed.body.data.url).toContain(`acct_${otherShopId}`);
      expect(gateway.accounts.length).toBe(accountsBefore);
    });

    it("never trusts the return from Stripe: the status only changes when Stripe says so", async () => {
      // The merchant comes back from the onboarding page without finishing: still ONBOARDING_REQUIRED.
      const synced = await request(app.getHttpServer()).post(other("/payouts/sync")).set(auth(owner)).expect(200);
      expect(synced.body.data.status).toBe("ONBOARDING_REQUIRED");
      expect(synced.body.data.requirements.currentlyDue.map((entry: { label: string }) => entry.label)).toEqual([
        "Type d'entreprise",
        "Compte bancaire (IBAN) pour les virements",
        "Date de naissance du représentant légal",
      ]);
    });

    it("follows account.updated: restricted with the missing information, then pending, then enabled", async () => {
      const accountUpdated = (secret = CONNECT_WEBHOOK_SECRET, id?: string) => webhook("account.updated", { id: `acct_${otherShopId}`, object: "account" }, id, secret);

      gateway.accountStates.set(`acct_${otherShopId}`, ACCOUNT_STATES.restricted);
      // A forged event is rejected and changes nothing.
      await accountUpdated("whsec_forged").expect(400);
      expect((await payouts()).status).toBe("ONBOARDING_REQUIRED");

      await accountUpdated().expect(200);
      const restricted = await payouts();
      expect(restricted.status).toBe("RESTRICTED");
      expect(restricted.capabilities).toEqual({ cardPayments: "inactive", transfers: "inactive", payouts: false });
      expect(restricted.disabledReason).toBe("Des informations demandées par Stripe n'ont pas été fournies à temps.");
      expect(restricted.requirements.pastDue.map((entry: { label: string }) => entry.label)).toEqual([
        "Type d'entreprise",
        "Secteur d'activité",
        "Description de l'activité",
        "Téléphone du service client",
        "Site web de l'entreprise",
        "Adresse du représentant légal",
        "Date de naissance du représentant légal",
        "E-mail du représentant légal",
        "Nom du représentant légal",
        "Téléphone du représentant légal",
      ]);
      // Only requirement KEYS are stored, never personal values.
      expect(JSON.stringify((await prisma.client.shop.findUniqueOrThrow({ where: { id: otherShopId } })).stripeAccountSnapshot)).not.toMatch(/@|\d{4}-\d{2}-\d{2}/);

      // Manual sync ("Actualiser le statut") while Stripe verifies.
      gateway.accountStates.set(`acct_${otherShopId}`, ACCOUNT_STATES.pending);
      expect((await request(app.getHttpServer()).post(other("/payouts/sync")).set(auth(customer)).expect(200)).body.data.status).toBe("PENDING");
      expect((await request(app.getHttpServer()).get(`/api/v1/payments/config?shop=${OTHER_SHOP}`).expect(200)).body.data).toEqual({ cardPaymentEnabled: false });

      // Verified: card payments + payouts active → ENABLED, card payment offered. The same event replayed is a no-op.
      gateway.accountStates.set(`acct_${otherShopId}`, ACCOUNT_STATES.enabled);
      const enabledEventId = `evt_account_enabled_${Date.now()}`;
      await accountUpdated(CONNECT_WEBHOOK_SECRET, enabledEventId).expect(200);
      expect((await payouts()).status).toBe("ENABLED");
      expect((await request(app.getHttpServer()).get(`/api/v1/payments/config?shop=${OTHER_SHOP}`).expect(200)).body.data).toEqual({ cardPaymentEnabled: true });
      gateway.accountStates.set(`acct_${otherShopId}`, ACCOUNT_STATES.restricted);
      await accountUpdated(CONNECT_WEBHOOK_SECRET, enabledEventId).expect(200);
      expect((await payouts()).status).toBe("ENABLED");
      gateway.accountStates.set(`acct_${otherShopId}`, ACCOUNT_STATES.enabled);
    });

    it("ignores account.updated for an account that belongs to no shop", async () => {
      await webhook("account.updated", { id: "acct_unknown", object: "account" }, undefined, CONNECT_WEBHOOK_SECRET).expect(200);
    });
  });
});
