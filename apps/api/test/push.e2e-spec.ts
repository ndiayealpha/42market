import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { PUSH_CONFIG, PUSH_SENDER, type PushConfig, type PushSender, type PushTarget } from "../src/push/push-sender.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { createTestShop, deleteTestShop, deleteTestUsers, type FixtureProduct, validPickupSlot } from "./helpers/shop-fixture.js";

const SHOP = "e2e-push-shop";

/** Web push: server config, browser subscriptions, and pushes sent with the order notices. */
describe("Web push (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentEmails: SentEmail[] = [];
  const pushes: Array<{ endpoint: string; message: { title: string; body: string; url: string } }> = [];
  /** Endpoints the fake push service answers 410 Gone for. */
  const goneEndpoints = new Set<string>();
  // Mutable: tests flip the server between "no VAPID keys" and "configured".
  const config: PushConfig = { publicKey: null, privateKey: null, subject: "mailto:test@example.com" };
  const fakeSender: PushSender = {
    async send(target: PushTarget, payload: string) {
      if (goneEndpoints.has(target.endpoint)) throw Object.assign(new Error("Gone"), { statusCode: 410 });
      pushes.push({ endpoint: target.endpoint, message: JSON.parse(payload) });
    },
  };
  const emails = { owner: "e2e-push-owner@example.com", customer: "e2e-push-customer@example.com", other: "e2e-push-other@example.com" };
  let owner: { userId: string; accessToken: string };
  let customer: { userId: string; accessToken: string };
  let other: { userId: string; accessToken: string };
  let shopId: string;
  let products: FixtureProduct[];

  const auth = (user: { accessToken: string }) => ({ Authorization: `Bearer ${user.accessToken}` });
  const endpoint = (name: string) => `https://push.example.com/e2e/${name}`;
  const subscription = (name: string) => ({ endpoint: endpoint(name), keys: { p256dh: "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U", auth: "8eDyX_uCN0XRhSbY5hs7Hg" } });

  async function readyOrder(): Promise<string> {
    const placed = await request(app.getHttpServer())
      .post("/api/v1/orders")
      .set(auth(customer))
      .send({
        storeSlug: SHOP,
        storeName: "x",
        lines: [{ id: products[0].id, productId: products[0].id, name: "x", packagingLabel: "x", quantity: 1, unitPrice: 1, image: { alt: "x" } }],
        slot: validPickupSlot(),
        paymentMethod: "onsite",
      })
      .expect(201);
    const orderId: string = placed.body.data.id;
    const base = `/api/v1/merchant/shops/${shopId}/orders/${orderId}`;
    const board = await request(app.getHttpServer()).get(base).set(auth(owner)).expect(200);
    await request(app.getHttpServer()).patch(`${base}/items/${board.body.data.items[0].id}`).set(auth(owner)).send({ isPacked: true }).expect(200);
    await request(app.getHttpServer()).patch(base).set(auth(owner)).send({ status: "pret" }).expect(200);
    return orderId;
  }

  beforeAll(async () => {
    const mailerMock: Partial<MailerService> = {
      sendVerificationEmail: async (to, _firstName, token) => {
        sentEmails.push({ to, token, kind: "verify" });
      },
      sendPasswordResetEmail: async () => {},
      sendOrderNotice: async () => true,
    };
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailerService)
      .useValue(mailerMock)
      .overrideProvider(PUSH_CONFIG)
      .useValue(config)
      .overrideProvider(PUSH_SENDER)
      .useValue(fakeSender)
      .compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = moduleFixture.get(PrismaService);

    await deleteTestShop(prisma, SHOP);
    await deleteTestUsers(prisma, Object.values(emails));
    owner = await registerAndLogin(app, sentEmails, { email: emails.owner, firstName: "Awa" });
    customer = await registerAndLogin(app, sentEmails, { email: emails.customer, firstName: "Jane" });
    other = await registerAndLogin(app, sentEmails, { email: emails.other });
    ({ shopId, products } = await createTestShop(prisma, {
      slug: SHOP,
      members: [{ userId: owner.userId, role: "OWNER" }],
      products: [{ slug: "mangue", price: 2, stockQuantity: 100 }],
    }));
  });

  afterAll(async () => {
    await deleteTestShop(prisma, SHOP);
    await deleteTestUsers(prisma, Object.values(emails));
    await app.close();
  });

  it("is off without VAPID keys: no public key, subscriptions refused", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/push/config").expect(200);
    expect(response.body.data).toEqual({ enabled: false, publicKey: null });
    const refused = await request(app.getHttpServer()).post("/api/v1/push/subscriptions").set(auth(customer)).send(subscription("off"));
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe("PUSH_DISABLED");
  });

  describe("with VAPID keys", () => {
    beforeAll(() => {
      config.publicKey = "BPublicKeyForTests";
      config.privateKey = "private-key-for-tests";
    });

    it("serves the public key, never the private one", async () => {
      const response = await request(app.getHttpServer()).get("/api/v1/push/config").expect(200);
      expect(response.body.data).toEqual({ enabled: true, publicKey: "BPublicKeyForTests" });
    });

    it("subscribes a browser for the signed-in user only, and lets only its owner remove it", async () => {
      await request(app.getHttpServer()).post("/api/v1/push/subscriptions").send(subscription("a")).expect(401);
      await request(app.getHttpServer()).post("/api/v1/push/subscriptions").set(auth(customer)).send({ endpoint: "pas-une-url", keys: { p256dh: "x", auth: "y" } }).expect(400);
      await request(app.getHttpServer()).post("/api/v1/push/subscriptions").set(auth(customer)).send(subscription("a")).expect(201);
      expect(await prisma.client.pushSubscription.findUnique({ where: { endpoint: endpoint("a") } })).toMatchObject({ userId: customer.userId });

      await request(app.getHttpServer()).delete("/api/v1/push/subscriptions").set(auth(other)).send({ endpoint: endpoint("a") }).expect(200);
      expect(await prisma.client.pushSubscription.count({ where: { endpoint: endpoint("a") } })).toBe(1);

      // Same browser, another account signs in: the subscription follows the current user.
      await request(app.getHttpServer()).post("/api/v1/push/subscriptions").set(auth(other)).send(subscription("a")).expect(201);
      expect(await prisma.client.pushSubscription.findUnique({ where: { endpoint: endpoint("a") } })).toMatchObject({ userId: other.userId });
      await request(app.getHttpServer()).delete("/api/v1/push/subscriptions").set(auth(other)).send({ endpoint: endpoint("a") }).expect(200);
      expect(await prisma.client.pushSubscription.count({ where: { endpoint: endpoint("a") } })).toBe(0);
    });

    it("pushes the order notice only to customers who turned browser notifications on", async () => {
      await request(app.getHttpServer()).post("/api/v1/push/subscriptions").set(auth(customer)).send(subscription("phone")).expect(201);

      await prisma.client.user.update({ where: { id: customer.userId }, data: { webPushEnabled: false } });
      await readyOrder();
      expect(pushes.filter((push) => push.endpoint === endpoint("phone"))).toHaveLength(0);

      await prisma.client.user.update({ where: { id: customer.userId }, data: { webPushEnabled: true } });
      const orderId = await readyOrder();
      const received = pushes.filter((push) => push.endpoint === endpoint("phone"));
      expect(received).toHaveLength(1);
      expect(received[0].message.title).toContain("est prête");
      expect(received[0].message.url).toBe(`/main/commandes/${orderId}`);
      expect((await prisma.client.pushSubscription.findUniqueOrThrow({ where: { endpoint: endpoint("phone") } })).lastUsedAt).not.toBeNull();
    });

    it("forgets a browser the push service reports as gone (410), keeping the others", async () => {
      await request(app.getHttpServer()).post("/api/v1/push/subscriptions").set(auth(customer)).send(subscription("old-laptop")).expect(201);
      goneEndpoints.add(endpoint("old-laptop"));
      const before = pushes.length;
      await readyOrder();
      expect(await prisma.client.pushSubscription.count({ where: { endpoint: endpoint("old-laptop") } })).toBe(0);
      expect(await prisma.client.pushSubscription.count({ where: { endpoint: endpoint("phone") } })).toBe(1);
      expect(pushes.length).toBe(before + 1);
    });

    it("pushes a new order to the shop's owner when they opted in", async () => {
      await prisma.client.user.update({ where: { id: owner.userId }, data: { webPushEnabled: true } });
      await request(app.getHttpServer()).post("/api/v1/push/subscriptions").set(auth(owner)).send(subscription("counter")).expect(201);
      await readyOrder();
      const atCounter = pushes.filter((push) => push.endpoint === endpoint("counter"));
      expect(atCounter.some((push) => push.message.title.startsWith("Nouvelle commande") && push.message.url.startsWith("/commercant/commandes/"))).toBe(true);
    });
  });
});
