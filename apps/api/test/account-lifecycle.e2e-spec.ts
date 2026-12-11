import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";

import { anonymizedEmail } from "../src/account/account-deletion.service.js";
import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { createTestShop, deleteTestShop, deleteTestUsers, type FixtureProduct, validPickupSlot } from "./helpers/shop-fixture.js";

const SHOP = "e2e-account-shop";
const PASSWORD = "Password123!";

/** The account page: personal info, password change, data export and RGPD erasure. */
describe("Account lifecycle (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentEmails: SentEmail[] = [];
  const deletedEmails: string[] = [];
  const emails = {
    owner: "e2e-account-owner@example.com",
    editor: "e2e-account-editor@example.com",
    password: "e2e-account-password@example.com",
    leaver: "e2e-account-leaver@example.com",
    busy: "e2e-account-busy@example.com",
  };
  let owner: { userId: string; accessToken: string; refreshToken: string };
  let shopId: string;
  let products: FixtureProduct[];
  const deletedUserIds: string[] = [];

  const auth = (user: { accessToken: string }) => ({ Authorization: `Bearer ${user.accessToken}` });

  beforeAll(async () => {
    const mailerMock: Partial<MailerService> = {
      sendVerificationEmail: async (to, _firstName, token) => {
        sentEmails.push({ to, token, kind: "verify" });
      },
      sendPasswordResetEmail: async () => {},
      sendAccountDeletedEmail: async (to) => {
        deletedEmails.push(to);
      },
    };
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(MailerService).useValue(mailerMock).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = moduleFixture.get(PrismaService);

    await deleteTestShop(prisma, SHOP);
    await deleteTestUsers(prisma, Object.values(emails));
    owner = await registerAndLogin(app, sentEmails, { email: emails.owner, firstName: "Awa" });
    ({ shopId, products } = await createTestShop(prisma, { slug: SHOP, members: [{ userId: owner.userId, role: "OWNER" }], products: [{ slug: "mangue", price: 2, stockQuantity: 50 }] }));
  });

  afterAll(async () => {
    await deleteTestShop(prisma, SHOP);
    await deleteTestUsers(prisma, Object.values(emails));
    // Erased accounts no longer carry their e-mail.
    await prisma.client.order.deleteMany({ where: { userId: { in: deletedUserIds } } });
    await prisma.client.user.deleteMany({ where: { id: { in: deletedUserIds } } });
    await app.close();
  });

  describe("personal info", () => {
    it("reads and updates name, phone and newsletter — never the e-mail", async () => {
      const user = await registerAndLogin(app, sentEmails, { email: emails.editor, firstName: "Jane", lastName: "Doe" });
      const before = await request(app.getHttpServer()).get("/api/v1/account/personal-info").set(auth(user)).expect(200);
      expect(before.body.data).toEqual({ firstName: "Jane", lastName: "Doe", email: emails.editor, phone: null, newsletterOptIn: false });

      const updated = await request(app.getHttpServer())
        .patch("/api/v1/account/personal-info")
        .set(auth(user))
        .send({ firstName: " Janet ", lastName: "Diallo", phone: "06 12 34 56 78", newsletterOptIn: true, email: "hijack@example.com" })
        .expect(200);
      expect(updated.body.data).toEqual({ firstName: "Janet", lastName: "Diallo", email: emails.editor, phone: "06 12 34 56 78", newsletterOptIn: true });

      const settings = await request(app.getHttpServer()).get("/api/v1/account/settings").set(auth(user)).expect(200);
      expect(settings.body.data).toMatchObject({ phone: "06 12 34 56 78", passwordChangedAtIso: null, favoriteStoreCount: 0 });

      await request(app.getHttpServer()).patch("/api/v1/account/personal-info").set(auth(user)).send({ firstName: "Janet", lastName: "Diallo", phone: "", newsletterOptIn: true }).expect(200);
      const cleared = await request(app.getHttpServer()).get("/api/v1/account/personal-info").set(auth(user)).expect(200);
      expect(cleared.body.data.phone).toBeNull();
    });

    it("rejects an invalid phone or an empty name", async () => {
      const user = await registerAndLogin(app, sentEmails, { email: emails.editor });
      const bad = await request(app.getHttpServer()).patch("/api/v1/account/personal-info").set(auth(user)).send({ firstName: "", lastName: "Doe", phone: "123", newsletterOptIn: false });
      expect(bad.status).toBe(400);
      expect(bad.body.fieldErrors.map((error: { field: string }) => error.field).sort()).toEqual(["firstName", "phone"]);
    });
  });

  describe("password change", () => {
    it("needs the current password, signs every other session out and keeps the caller signed in", async () => {
      const user = await registerAndLogin(app, sentEmails, { email: emails.password });
      const otherDevice = await request(app.getHttpServer()).post("/api/v1/auth/login").send({ email: emails.password, password: PASSWORD }).expect(200);

      const wrong = await request(app.getHttpServer()).post("/api/v1/account/password").set(auth(user)).send({ currentPassword: "Nope123!", newPassword: "NewPassword1!" });
      expect(wrong.status).toBe(400);
      expect(wrong.body.code).toBe("INVALID_PASSWORD");
      const weak = await request(app.getHttpServer()).post("/api/v1/account/password").set(auth(user)).send({ currentPassword: PASSWORD, newPassword: "short" });
      expect(weak.status).toBe(400);
      const same = await request(app.getHttpServer()).post("/api/v1/account/password").set(auth(user)).send({ currentPassword: PASSWORD, newPassword: PASSWORD });
      expect(same.body.code).toBe("PASSWORD_UNCHANGED");

      const changed = await request(app.getHttpServer()).post("/api/v1/account/password").set(auth(user)).send({ currentPassword: PASSWORD, newPassword: "NewPassword1!" }).expect(200);
      const freshRefreshToken: string = changed.body.data.refreshToken;

      await request(app.getHttpServer()).post("/api/v1/auth/refresh").send({ refreshToken: otherDevice.body.data.refreshToken }).expect(401);
      await request(app.getHttpServer()).post("/api/v1/auth/refresh").send({ refreshToken: user.refreshToken }).expect(401);
      await request(app.getHttpServer()).post("/api/v1/auth/refresh").send({ refreshToken: freshRefreshToken }).expect(200);

      await request(app.getHttpServer()).post("/api/v1/auth/login").send({ email: emails.password, password: PASSWORD }).expect(401);
      await request(app.getHttpServer()).post("/api/v1/auth/login").send({ email: emails.password, password: "NewPassword1!" }).expect(200);
      const settings = await request(app.getHttpServer()).get("/api/v1/account/settings").set(auth(user)).expect(200);
      expect(settings.body.data.passwordChangedAtIso).not.toBeNull();
    });
  });

  describe("data export", () => {
    it("returns the person's account, orders and favorites", async () => {
      const user = await registerAndLogin(app, sentEmails, { email: emails.editor, firstName: "Jane" });
      await request(app.getHttpServer()).put(`/api/v1/favorites/store/${SHOP}`).set(auth(user)).expect(200);
      const exported = await request(app.getHttpServer()).get("/api/v1/account/export").set(auth(user)).expect(200);
      expect(exported.body.data.account).toMatchObject({ email: emails.editor });
      expect(exported.body.data.favorites).toEqual([expect.objectContaining({ kind: "STORE", itemId: SHOP })]);
      expect(Array.isArray(exported.body.data.orders)).toBe(true);
    });
  });

  describe("account deletion (RGPD)", () => {
    it("erases personal data, keeps the anonymized orders, cancels unstarted ones and signs out everywhere", async () => {
      const leaver = await registerAndLogin(app, sentEmails, { email: emails.leaver, firstName: "Léa", lastName: "Martin" });
      deletedUserIds.push(leaver.userId);
      const stockBefore = (await prisma.client.product.findUniqueOrThrow({ where: { id: products[0].id } })).stockQuantity;
      const order = await request(app.getHttpServer())
        .post("/api/v1/orders")
        .set(auth(leaver))
        .send({
          storeSlug: SHOP,
          storeName: "x",
          note: "Appelez-moi au 06 11 22 33 44",
          lines: [{ id: "l", productId: products[0].id, name: "x", packagingLabel: "x", quantity: 2, unitPrice: 1, image: { alt: "x" } }],
          slot: validPickupSlot(),
          paymentMethod: "onsite",
        })
        .expect(201);
      await request(app.getHttpServer()).put("/api/v1/favorites/product/x").set(auth(leaver)).expect(200);
      // A browser subscribed to push, and a written review (inserted directly: reviewing needs a collected order).
      await prisma.client.pushSubscription.create({
        data: { id: `push-${leaver.userId}`, userId: leaver.userId, endpoint: `https://push.example.test/${leaver.userId}`, p256dh: "k", auth: "a", userAgent: "Safari iPhone" },
      });
      await prisma.client.review.create({
        data: { id: `review-${leaver.userId}`, shopId, userId: leaver.userId, orderId: order.body.data.id, rating: 4, comment: "Merci, signé Léa Martin du 3e" },
      });
      const exported = await request(app.getHttpServer()).get("/api/v1/account/export").set(auth(leaver)).expect(200);
      expect(exported.body.data.reviews).toEqual([expect.objectContaining({ rating: 4, comment: "Merci, signé Léa Martin du 3e" })]);
      expect(exported.body.data.pushDevices).toEqual([expect.objectContaining({ device: "Safari iPhone" })]);

      const wrong = await request(app.getHttpServer()).delete("/api/v1/account").set(auth(leaver)).send({ password: "Wrong123!" });
      expect(wrong.status).toBe(400);
      expect(wrong.body.code).toBe("INVALID_PASSWORD");

      await request(app.getHttpServer()).delete("/api/v1/account").set(auth(leaver)).send({ password: PASSWORD }).expect(200);

      const user = await prisma.client.user.findUniqueOrThrow({ where: { id: leaver.userId } });
      expect(user).toMatchObject({ email: anonymizedEmail(leaver.userId), firstName: "Compte", lastName: "supprimé", phoneNumber: null, isActive: false });
      expect(user.deletedAt).not.toBeNull();
      expect(await prisma.client.favorite.count({ where: { userId: leaver.userId } })).toBe(0);
      expect(await prisma.client.session.count({ where: { userId: leaver.userId } })).toBe(0);
      expect(await prisma.client.pushSubscription.count({ where: { userId: leaver.userId } })).toBe(0);
      // The rating stays (the shop's average doesn't move), the free text goes.
      expect(await prisma.client.review.findUniqueOrThrow({ where: { id: `review-${leaver.userId}` } })).toMatchObject({ rating: 4, comment: null });

      const kept = await prisma.client.order.findUniqueOrThrow({ where: { id: order.body.data.id } });
      expect(kept).toMatchObject({ status: "CANCELLED", cancelledBy: "CUSTOMER", note: null });
      expect((await prisma.client.product.findUniqueOrThrow({ where: { id: products[0].id } })).stockQuantity).toBe(stockBefore);
      const board = await request(app.getHttpServer()).get(`/api/v1/merchant/shops/${shopId}/orders/${order.body.data.id}`).set(auth(owner)).expect(200);
      expect(board.body.data.customerName).toBe("Compte S.");

      expect(deletedEmails).toContain(emails.leaver);
      await request(app.getHttpServer()).post("/api/v1/auth/refresh").send({ refreshToken: leaver.refreshToken }).expect(401);
      await request(app.getHttpServer()).post("/api/v1/auth/login").send({ email: emails.leaver, password: PASSWORD }).expect(401);

      // The address is free again.
      const again = await registerAndLogin(app, sentEmails, { email: emails.leaver });
      expect(again.userId).not.toBe(leaver.userId);
    });

    it("refuses while an order is being prepared, or while the person owns a shop", async () => {
      const busy = await registerAndLogin(app, sentEmails, { email: emails.busy });
      const order = await request(app.getHttpServer())
        .post("/api/v1/orders")
        .set(auth(busy))
        .send({
          storeSlug: SHOP,
          storeName: "x",
          lines: [{ id: "l", productId: products[0].id, name: "x", packagingLabel: "x", quantity: 1, unitPrice: 1, image: { alt: "x" } }],
          slot: validPickupSlot(),
          paymentMethod: "onsite",
        })
        .expect(201);
      await request(app.getHttpServer()).patch(`/api/v1/merchant/shops/${shopId}/orders/${order.body.data.id}`).set(auth(owner)).send({ status: "en-preparation" }).expect(200);
      const blocked = await request(app.getHttpServer()).delete("/api/v1/account").set(auth(busy)).send({ password: PASSWORD });
      expect(blocked.status).toBe(409);
      expect(blocked.body.code).toBe("ACCOUNT_HAS_OPEN_ORDER");

      const ownerBlocked = await request(app.getHttpServer()).delete("/api/v1/account").set(auth(owner)).send({ password: PASSWORD });
      expect(ownerBlocked.status).toBe(409);
      expect(ownerBlocked.body.code).toBe("ACCOUNT_OWNS_SHOP");
      expect((await prisma.client.user.findUniqueOrThrow({ where: { id: owner.userId } })).isActive).toBe(true);
    });
  });
});
