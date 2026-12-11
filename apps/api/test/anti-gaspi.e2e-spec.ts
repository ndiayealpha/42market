import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { createId } from "@paralleldrive/cuid2";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { createTestShop, deleteTestShop, deleteTestUsers, type FixtureProduct } from "./helpers/shop-fixture.js";

const SHOP = "e2e-antigaspi-shop";

/** Stocks › Date courte: real figures, and the flash-sale alert to the shop's followers. */
describe("Anti-gaspi (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentEmails: SentEmail[] = [];
  const emails = { owner: "e2e-antigaspi-owner@example.com", member: "e2e-antigaspi-member@example.com", fan: "e2e-antigaspi-fan@example.com", other: "e2e-antigaspi-other@example.com" };
  let owner: { userId: string; accessToken: string };
  let member: { userId: string; accessToken: string };
  let fan: { userId: string; accessToken: string };
  let shopId: string;
  let products: FixtureProduct[];

  const auth = (user: { accessToken: string }) => ({ Authorization: `Bearer ${user.accessToken}` });
  const base = () => `/api/v1/merchant/shops/${shopId}`;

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
    owner = await registerAndLogin(app, sentEmails, { email: emails.owner });
    member = await registerAndLogin(app, sentEmails, { email: emails.member });
    fan = await registerAndLogin(app, sentEmails, { email: emails.fan });
    await registerAndLogin(app, sentEmails, { email: emails.other });
    ({ shopId, products } = await createTestShop(prisma, {
      slug: SHOP,
      members: [
        { userId: owner.userId, role: "OWNER" },
        { userId: member.userId, role: "MEMBER" },
      ],
      products: [
        { slug: "yaourt", price: 2, stockQuantity: 5 },
        { slug: "pain", price: 1.5, stockQuantity: 4 },
        { slug: "riz", price: 3, stockQuantity: 50 },
      ],
    }));
    // Yaourt and pain expire tomorrow; riz keeps.
    const tomorrow = new Date(Date.now() + 24 * 3_600_000);
    await prisma.client.product.updateMany({ where: { id: { in: [products[0].id, products[1].id] } }, data: { expiresAt: tomorrow } });
    await request(app.getHttpServer()).post("/api/v1/favorites").set(auth(fan)).send({ kind: "store", itemId: SHOP });
    await prisma.client.favorite.upsert({
      where: { userId_kind_itemId: { userId: fan.userId, kind: "STORE", itemId: SHOP } },
      create: { id: createId(), userId: fan.userId, kind: "STORE", itemId: SHOP },
      update: {},
    });
  });

  afterAll(async () => {
    await prisma.client.notification.deleteMany({ where: { user: { email: { in: Object.values(emails) } } } });
    await deleteTestShop(prisma, SHOP);
    await deleteTestUsers(prisma, Object.values(emails));
    await app.close();
  });

  it("computes the short-dated figures over the whole catalog", async () => {
    const summary = await request(app.getHttpServer()).get(`${base()}/anti-gaspi`).set(auth(member)).expect(200);
    expect(summary.body.data).toEqual({
      shortDatedCount: 2,
      potentialRevenue: 16, // 5 × 2 € + 4 × 1,50 €
      onSaleCount: 0,
      followerCount: 1,
      lastAlertAtIso: null,
      nextAlertAtIso: null,
    });
  });

  it("alerts followers only with something on sale, once per 24 h, and only for those allowed to edit stock", async () => {
    const nothing = await request(app.getHttpServer()).post(`${base()}/anti-gaspi/alert`).set(auth(owner));
    expect(nothing.status).toBe(409);
    expect(nothing.body.code).toBe("NOTHING_ON_SALE");

    await request(app.getHttpServer()).patch(`${base()}/products/${products[0].id}`).set(auth(owner)).send({ price: 1, compareAtPrice: 2 }).expect(200);
    await request(app.getHttpServer()).post(`${base()}/anti-gaspi/alert`).set(auth(member)).expect(403);

    const sent = await request(app.getHttpServer()).post(`${base()}/anti-gaspi/alert`).set(auth(owner)).expect(200);
    expect(sent.body.data.notifiedCount).toBe(1);
    expect(sent.body.data.summary).toMatchObject({ onSaleCount: 1, potentialRevenue: 11 });
    expect(sent.body.data.summary.nextAlertAtIso).not.toBeNull();

    const feed = await request(app.getHttpServer()).get("/api/v1/notifications?status=all&category=ventes-flash&cursor=0").set(auth(fan)).expect(200);
    expect(feed.body.data.notifications).toHaveLength(1);
    expect(feed.body.data.notifications[0]).toMatchObject({ type: "flash-sale", payload: { storeName: `Shop ${SHOP}`, href: `/main/epiceries/${SHOP}/bons-plans` } });

    const again = await request(app.getHttpServer()).post(`${base()}/anti-gaspi/alert`).set(auth(owner));
    expect(again.status).toBe(409);
    expect(again.body.code).toBe("FLASH_ALERT_TOO_SOON");
  });
});
