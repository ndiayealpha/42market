import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { createTestShop, deleteTestShop, deleteTestUsers, type FixtureProduct, validPickupSlot } from "./helpers/shop-fixture.js";

const SHOP = "e2e-dashboard-shop";

/** The back-office dashboard's own figures (top products) and the Profil screen's weekly hours / phone. */
describe("Merchant dashboard & profile (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentEmails: SentEmail[] = [];
  const emails = { owner: "e2e-dashboard-owner@example.com", member: "e2e-dashboard-member@example.com", customer: "e2e-dashboard-customer@example.com" };
  let owner: { userId: string; accessToken: string };
  let member: { userId: string; accessToken: string };
  let customer: { userId: string; accessToken: string };
  let shopId: string;
  let products: FixtureProduct[];

  const auth = (user: { accessToken: string }) => ({ Authorization: `Bearer ${user.accessToken}` });
  const base = () => `/api/v1/merchant/shops/${shopId}`;

  async function placeOrder(lines: Array<{ product: FixtureProduct; quantity: number }>): Promise<string> {
    const response = await request(app.getHttpServer())
      .post("/api/v1/orders")
      .set(auth(customer))
      .send({
        storeSlug: SHOP,
        storeName: "x",
        lines: lines.map(({ product, quantity }) => ({ id: product.id, productId: product.id, name: "x", packagingLabel: "x", quantity, unitPrice: 1, image: { alt: "x" } })),
        slot: validPickupSlot(),
        paymentMethod: "onsite",
      })
      .expect(201);
    return response.body.data.id;
  }

  beforeAll(async () => {
    const mailerMock: Partial<MailerService> = {
      sendVerificationEmail: async (to, _firstName, token) => {
        sentEmails.push({ to, token, kind: "verify" });
      },
      sendPasswordResetEmail: async () => {},
      sendOrderNotice: async () => true,
    };
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(MailerService).useValue(mailerMock).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = moduleFixture.get(PrismaService);

    await deleteTestShop(prisma, SHOP);
    await deleteTestUsers(prisma, Object.values(emails));
    owner = await registerAndLogin(app, sentEmails, { email: emails.owner, firstName: "Awa" });
    member = await registerAndLogin(app, sentEmails, { email: emails.member });
    customer = await registerAndLogin(app, sentEmails, { email: emails.customer });
    ({ shopId, products } = await createTestShop(prisma, {
      slug: SHOP,
      members: [
        { userId: owner.userId, role: "OWNER" },
        { userId: member.userId, role: "MEMBER" },
      ],
      products: ["mangue", "papaye", "goyave", "ananas"].map((slug) => ({ slug, price: 2, stockQuantity: 100 })),
    }));
  });

  afterAll(async () => {
    await prisma.client.notification.deleteMany({ where: { user: { email: { in: Object.values(emails) } } } });
    await deleteTestShop(prisma, SHOP);
    await deleteTestUsers(prisma, Object.values(emails));
    await app.close();
  });

  describe("top products", () => {
    it("is empty for a shop without sales", async () => {
      const response = await request(app.getHttpServer()).get(`${base()}/top-products`).set(auth(owner)).expect(200);
      expect(response.body.data).toMatchObject({ days: 7, products: [] });
    });

    it("ranks the last 7 days' units, without cancelled orders, missing items or older orders", async () => {
      const [mangue, papaye, goyave, ananas] = products;
      await placeOrder([
        { product: mangue, quantity: 2 },
        { product: papaye, quantity: 3 },
      ]);
      const second = await placeOrder([
        { product: mangue, quantity: 2 },
        { product: goyave, quantity: 1 },
      ]);
      // Missing at preparation: not sold.
      await prisma.client.orderItem.updateMany({ where: { orderId: second, productId: goyave.id }, data: { isAvailable: false } });
      const cancelled = await placeOrder([{ product: ananas, quantity: 9 }]);
      await prisma.client.order.update({ where: { id: cancelled }, data: { status: "CANCELLED", cancelledBy: "CUSTOMER", cancelledAt: new Date() } });
      const old = await placeOrder([{ product: goyave, quantity: 8 }]);
      await prisma.client.order.update({ where: { id: old }, data: { createdAt: new Date(Date.now() - 8 * 24 * 3_600_000) } });

      const response = await request(app.getHttpServer()).get(`${base()}/top-products`).set(auth(owner)).expect(200);
      expect(response.body.data.products).toEqual([
        { rank: 1, productId: mangue.id, name: "Produit mangue", packagingLabel: "la pièce", imageUrl: null, unitsSold: 4 },
        { rank: 2, productId: papaye.id, name: "Produit papaye", packagingLabel: "la pièce", imageUrl: null, unitsSold: 3 },
      ]);
    });

    it("is hidden from non-members (404, the shop is not advertised)", async () => {
      await request(app.getHttpServer()).get(`${base()}/top-products`).expect(401);
      await request(app.getHttpServer()).get(`${base()}/top-products`).set(auth(customer)).expect(404);
    });
  });

  describe("profile: weekly hours & phone", () => {
    it("exposes the per-weekday table", async () => {
      const response = await request(app.getHttpServer()).get(`${base()}/profile`).set(auth(member)).expect(200);
      expect(response.body.data.weeklyHours.mon).toEqual({ open: "08:00", close: "20:00" });
      expect(response.body.data).toMatchObject({ phone: null, neighborhood: null });
    });

    it("replaces the whole table (closed days dropped) and saves the phone", async () => {
      const weeklyHours = { sat: { open: "09:00", close: "21:00" }, mon: { open: "08:30", close: "20:30" }, fri: { open: "08:30", close: "21:00" } };
      const response = await request(app.getHttpServer()).patch(`${base()}/profile`).set(auth(owner)).send({ weeklyHours, phone: "04 77 12 34 56" }).expect(200);
      expect(response.body.data).toMatchObject({ phone: "04 77 12 34 56", weeklyHours, openingHours: { opensAt: "08:30", closesAt: "20:30" } });
      const shop = await prisma.client.shop.findUniqueOrThrow({ where: { id: shopId } });
      // Closed days absent (jsonb keeps its own key order).
      expect(Object.keys(shop.openingHours as object).sort()).toEqual(["fri", "mon", "sat"]);
    });

    it("rejects a day closing before it opens, and a malformed phone", async () => {
      await request(app.getHttpServer()).patch(`${base()}/profile`).set(auth(owner)).send({ weeklyHours: { tue: { open: "19:00", close: "09:00" } } }).expect(400);
      await request(app.getHttpServer()).patch(`${base()}/profile`).set(auth(owner)).send({ phone: "abc" }).expect(400);
    });

    it("saves the in-store services shown on the listing, and refuses an unknown one", async () => {
      const response = await request(app.getHttpServer()).patch(`${base()}/profile`).set(auth(owner)).send({ services: ["envoi-colis", "transfert-argent"] }).expect(200);
      expect(response.body.data.services).toEqual(["transfert-argent", "envoi-colis"]);
      await request(app.getHttpServer()).patch(`${base()}/profile`).set(auth(owner)).send({ services: ["livraison-drone"] }).expect(400);
      const cleared = await request(app.getHttpServer()).patch(`${base()}/profile`).set(auth(owner)).send({ services: [] }).expect(200);
      expect(cleared.body.data.services).toEqual([]);
    });

    it("clears the phone with null, and stays owner/manager only", async () => {
      const response = await request(app.getHttpServer()).patch(`${base()}/profile`).set(auth(owner)).send({ phone: null }).expect(200);
      expect(response.body.data.phone).toBeNull();
      await request(app.getHttpServer()).patch(`${base()}/profile`).set(auth(member)).send({ phone: "04 77 12 34 56" }).expect(403);
    });
  });
});
