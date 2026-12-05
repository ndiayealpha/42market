import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { merchantReviewsPageResponseSchema, orderReviewResponseSchema, shopReviewsPageResponseSchema } from "@42markets/contracts";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { createTestShop, deleteTestShop, deleteTestUsers, type FixtureProduct, validPickupSlot } from "./helpers/shop-fixture.js";

const SHOP = "e2e-reviews-shop";

/** Lot 7: reviews by customers of collected orders, the shop's rating, the shop's answer, moderation. */
describe("Reviews (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentEmails: SentEmail[] = [];
  const emails = {
    owner: "e2e-reviews-owner@example.com",
    member: "e2e-reviews-member@example.com",
    customer: "e2e-reviews-customer@example.com",
    other: "e2e-reviews-other@example.com",
    admin: "e2e-reviews-admin@example.com",
  };
  type Session = { userId: string; accessToken: string };
  let owner: Session;
  let member: Session;
  let customer: Session;
  let other: Session;
  let admin: Session;
  let shopId: string;
  let products: FixtureProduct[];

  const auth = (user: Session) => ({ Authorization: `Bearer ${user.accessToken}` });
  const merchant = (path: string) => `/api/v1/merchant/shops/${shopId}${path}`;

  async function placeOrder(by: Session): Promise<string> {
    const placed = await request(app.getHttpServer())
      .post("/api/v1/orders")
      .set(auth(by))
      .send({
        storeSlug: SHOP,
        storeName: "x",
        lines: [{ id: products[0].id, productId: products[0].id, name: "x", packagingLabel: "x", quantity: 1, unitPrice: 1, image: { alt: "x" } }],
        slot: validPickupSlot(),
        paymentMethod: "onsite",
      })
      .expect(201);
    return placed.body.data.id;
  }

  /** Through the real merchant flow: packed, ready, handed over with the customer's code. */
  async function collect(orderId: string): Promise<void> {
    const board = await request(app.getHttpServer()).get(merchant(`/orders/${orderId}`)).set(auth(owner)).expect(200);
    for (const item of board.body.data.items) {
      await request(app.getHttpServer()).patch(merchant(`/orders/${orderId}/items/${item.id}`)).set(auth(owner)).send({ isPacked: true }).expect(200);
    }
    await request(app.getHttpServer()).patch(merchant(`/orders/${orderId}`)).set(auth(owner)).send({ status: "pret" }).expect(200);
    const { pin } = await prisma.client.order.findUniqueOrThrow({ where: { id: orderId } });
    await request(app.getHttpServer()).patch(merchant(`/orders/${orderId}`)).set(auth(owner)).send({ status: "termine", pin }).expect(200);
  }

  const review = (orderId: string, by: Session, body: Record<string, unknown>) => request(app.getHttpServer()).post(`/api/v1/orders/${orderId}/review`).set(auth(by)).send(body);
  const shopRating = async () => (await request(app.getHttpServer()).get(`/api/v1/shops/${SHOP}`).expect(200)).body.data.shop as { rating: number; reviewCount: number };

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
    member = await registerAndLogin(app, sentEmails, { email: emails.member, firstName: "Moussa" });
    customer = await registerAndLogin(app, sentEmails, { email: emails.customer, firstName: "Jane", lastName: "Doe" });
    other = await registerAndLogin(app, sentEmails, { email: emails.other, firstName: "Paul", lastName: "Martin" });
    admin = await registerAndLogin(app, sentEmails, { email: emails.admin });
    await prisma.client.user.update({ where: { id: admin.userId }, data: { role: "ADMIN" } });
    ({ shopId, products } = await createTestShop(prisma, {
      slug: SHOP,
      members: [
        { userId: owner.userId, role: "OWNER" },
        { userId: member.userId, role: "MEMBER" },
      ],
      products: [{ slug: "mangue", price: 2, stockQuantity: 100 }],
    }));
  });

  afterAll(async () => {
    await deleteTestShop(prisma, SHOP);
    await deleteTestUsers(prisma, Object.values(emails));
    await app.close();
  });

  it("only lets the customer review a collected order of theirs, once", async () => {
    expect(await shopRating()).toEqual(expect.objectContaining({ rating: 0, reviewCount: 0 }));

    const orderId = await placeOrder(customer);
    const notYet = await review(orderId, customer, { rating: 5 });
    expect(notYet.status).toBe(409);
    expect(notYet.body.code).toBe("ORDER_NOT_COLLECTED");
    const view = await request(app.getHttpServer()).get(`/api/v1/orders/${orderId}/review`).set(auth(customer)).expect(200);
    expect(view.body.data).toMatchObject({ canReview: false, review: null });

    await collect(orderId);
    await review(orderId, other, { rating: 1 }).expect(404);
    await review(orderId, customer, { rating: 6 }).expect(400);
    await review(orderId, customer, { rating: 4, comment: "  Accueil chaleureux  " }).expect(200);
    // A second submission edits the same review — still one per order.
    const edited = await review(orderId, customer, { rating: 5, comment: "Accueil chaleureux, produits frais." }).expect(200);
    expect(orderReviewResponseSchema.safeParse(edited.body.data).success).toBe(true);
    expect(edited.body.data).toMatchObject({ canReview: true, review: { rating: 5, comment: "Accueil chaleureux, produits frais.", canEdit: true, status: "PUBLISHED" } });
    expect(await prisma.client.review.count({ where: { orderId } })).toBe(1);

    // After the edit window, it's locked.
    await prisma.client.review.updateMany({ where: { orderId }, data: { createdAt: new Date(Date.now() - 31 * 86_400_000) } });
    const locked = await review(orderId, customer, { rating: 1 });
    expect(locked.status).toBe(409);
    expect(locked.body.code).toBe("REVIEW_LOCKED");
  });

  it("computes the shop's rating from published reviews and pages them, newest first", async () => {
    const second = await placeOrder(other);
    await collect(second);
    await review(second, other, { rating: 2 }).expect(200);

    expect(await shopRating()).toEqual(expect.objectContaining({ rating: 3.5, reviewCount: 2 }));
    const firstPage = await request(app.getHttpServer()).get(`/api/v1/shops/${SHOP}/reviews?limit=1`).expect(200);
    expect(shopReviewsPageResponseSchema.safeParse(firstPage.body.data).success).toBe(true);
    expect(firstPage.body.data).toMatchObject({ rating: 3.5, reviewCount: 2, totalCount: 2, nextCursor: 1 });
    expect(firstPage.body.data.reviews[0]).toMatchObject({ authorName: "Paul M.", rating: 2, comment: null });
    const lastPage = await request(app.getHttpServer()).get(`/api/v1/shops/${SHOP}/reviews?limit=1&cursor=1`).expect(200);
    expect(lastPage.body.data.nextCursor).toBeNull();
    expect(lastPage.body.data.reviews[0]).toMatchObject({ authorName: "Jane D.", rating: 5 });
  });

  it("lets the owner answer a review once; a member can read but not answer", async () => {
    const list = await request(app.getHttpServer()).get(merchant("/reviews")).set(auth(member)).expect(200);
    expect(merchantReviewsPageResponseSchema.safeParse(list.body.data).success).toBe(true);
    expect(list.body.data).toMatchObject({ reviewCount: 2, unansweredCount: 2, totalCount: 2 });
    const target = list.body.data.reviews.find((row: { authorName: string }) => row.authorName === "Jane D.");
    expect(target.orderReference).toMatch(/^CMD-/);

    await request(app.getHttpServer()).post(merchant(`/reviews/${target.id}/reply`)).set(auth(member)).send({ reply: "Merci !" }).expect(403);
    await request(app.getHttpServer()).post(merchant(`/reviews/${target.id}/reply`)).set(auth(owner)).send({ reply: "Merci Jane, à bientôt !" }).expect(200);
    const twice = await request(app.getHttpServer()).post(merchant(`/reviews/${target.id}/reply`)).set(auth(owner)).send({ reply: "Encore merci" });
    expect(twice.status).toBe(409);
    expect(twice.body.code).toBe("REVIEW_ALREADY_ANSWERED");

    const publicPage = await request(app.getHttpServer()).get(`/api/v1/shops/${SHOP}/reviews`).expect(200);
    const shown = publicPage.body.data.reviews.find((row: { id: string }) => row.id === target.id);
    expect(shown.merchantReply).toMatchObject({ text: "Merci Jane, à bientôt !" });
    await request(app.getHttpServer()).get(merchant("/reviews")).set(auth(customer)).expect(404);
  });

  it("lets the platform team hide a review: it no longer counts nor shows", async () => {
    const hiddenTarget = await prisma.client.review.findFirstOrThrow({ where: { shopId, rating: 2 } });
    await request(app.getHttpServer()).patch(`/api/v1/admin/reviews/${hiddenTarget.id}`).set(auth(customer)).send({ status: "HIDDEN" }).expect(404);
    await request(app.getHttpServer()).patch(`/api/v1/admin/reviews/${hiddenTarget.id}`).set(auth(admin)).send({ status: "HIDDEN" }).expect(200);

    expect(await shopRating()).toEqual(expect.objectContaining({ rating: 5, reviewCount: 1 }));
    const page = await request(app.getHttpServer()).get(`/api/v1/shops/${SHOP}/reviews`).expect(200);
    expect(page.body.data.reviews.map((row: { id: string }) => row.id)).not.toContain(hiddenTarget.id);
    const merchantView = await request(app.getHttpServer()).get(merchant("/reviews")).set(auth(owner)).expect(200);
    expect(merchantView.body.data.reviews.find((row: { id: string }) => row.id === hiddenTarget.id).status).toBe("HIDDEN");
    const hidden = await request(app.getHttpServer()).get("/api/v1/admin/reviews?status=HIDDEN").set(auth(admin)).expect(200);
    expect(hidden.body.data.reviews.map((row: { id: string }) => row.id)).toContain(hiddenTarget.id);
    // Its author can't edit it anymore.
    const mine = await request(app.getHttpServer()).get(`/api/v1/orders/${hiddenTarget.orderId}/review`).set(auth(other)).expect(200);
    expect(mine.body.data.review).toMatchObject({ status: "HIDDEN", canEdit: false });

    await request(app.getHttpServer()).patch(`/api/v1/admin/reviews/${hiddenTarget.id}`).set(auth(admin)).send({ status: "PUBLISHED" }).expect(200);
    expect(await shopRating()).toEqual(expect.objectContaining({ reviewCount: 2 }));
  });

  it("keeps a deleted customer's review without their name", async () => {
    await prisma.client.user.update({ where: { id: other.userId }, data: { deletedAt: new Date() } });
    const page = await request(app.getHttpServer()).get(`/api/v1/shops/${SHOP}/reviews`).expect(200);
    expect(page.body.data.reviews.map((row: { authorName: string }) => row.authorName)).toContain("Client 42 Markets");
    await prisma.client.user.update({ where: { id: other.userId }, data: { deletedAt: null } });
  });
});
