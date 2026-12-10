import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { SHOP_READINESS_MIN_PRODUCTS, shopReadinessSchema } from "@42markets/contracts";
import { createId } from "@paralleldrive/cuid2";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { createTestShop, deleteTestShop, deleteTestUsers, type FixtureProduct, validPickupSlot } from "./helpers/shop-fixture.js";

const SHOP = "e2e-readiness-shop";

/** A shop goes online only once its checklist is complete and its owner opens it; it can pause new orders. */
describe("Shop readiness (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentEmails: SentEmail[] = [];
  const emails = { owner: "e2e-readiness-owner@example.com", member: "e2e-readiness-member@example.com", customer: "e2e-readiness-customer@example.com" };
  let owner: { userId: string; accessToken: string };
  let member: { userId: string; accessToken: string };
  let customer: { userId: string; accessToken: string };
  let shopId: string;
  let products: FixtureProduct[];

  const auth = (user: { accessToken: string }) => ({ Authorization: `Bearer ${user.accessToken}` });
  const merchant = (path: string) => `/api/v1/merchant/shops/${shopId}${path}`;
  const readiness = async () => (await request(app.getHttpServer()).get(merchant("/readiness")).set(auth(owner)).expect(200)).body.data;
  const itemDone = (data: { items: Array<{ key: string; done: boolean }> }, key: string) => data.items.find((item) => item.key === key)?.done;
  const order = () =>
    request(app.getHttpServer())
      .post("/api/v1/orders")
      .set(auth(customer))
      .send({
        storeSlug: SHOP,
        storeName: "x",
        lines: [{ id: products[0].id, productId: products[0].id, name: "x", packagingLabel: "x", quantity: 1, unitPrice: 1, image: { alt: "x" } }],
        slot: validPickupSlot(),
        paymentMethod: "onsite",
      });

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
    customer = await registerAndLogin(app, sentEmails, { email: emails.customer });
    ({ shopId, products } = await createTestShop(prisma, {
      slug: SHOP,
      opened: false,
      members: [
        { userId: owner.userId, role: "OWNER" },
        { userId: member.userId, role: "MEMBER" },
      ],
      // One short of the threshold.
      products: Array.from({ length: SHOP_READINESS_MIN_PRODUCTS - 1 }, (_, index) => ({ slug: `produit-${index}`, price: 2, stockQuantity: 5 })),
    }));
  });

  afterAll(async () => {
    await deleteTestShop(prisma, SHOP);
    await deleteTestUsers(prisma, Object.values(emails));
    await app.close();
  });

  it("keeps an approved shop offline and refuses to open it while the checklist is incomplete", async () => {
    const data = await readiness();
    expect(shopReadinessSchema.safeParse(data).success).toBe(true);
    expect(data).toMatchObject({ canOpen: false, isOnline: false, openedAtIso: null, ordersPausedAtIso: null });
    expect([itemDone(data, "approved"), itemDone(data, "location"), itemDone(data, "opening-hours"), itemDone(data, "reachable-manager")]).toEqual([true, true, true, true]);
    expect([itemDone(data, "phone"), itemDone(data, "products")]).toEqual([false, false]);
    // Recommendations never block.
    expect(data.items.filter((item: { required: boolean }) => !item.required).map((item: { key: string }) => item.key)).toEqual(["card-payments", "push", "alert-test"]);

    const refused = await request(app.getHttpServer()).post(merchant("/open")).set(auth(owner)).expect(409);
    expect(refused.body.code).toBe("SHOP_NOT_READY");
    expect(refused.body.message).toContain("téléphone");

    // Invisible to customers, and no order possible.
    await request(app.getHttpServer()).get(`/api/v1/shops/${SHOP}`).expect(404);
    const list = await request(app.getHttpServer()).get("/api/v1/shops").expect(200);
    expect(list.body.data.shops.map((shop: { slug: string }) => shop.slug)).not.toContain(SHOP);
    await order().expect(404);
    // Pausing a shop that never opened makes no sense.
    expect((await request(app.getHttpServer()).post(merchant("/pause")).set(auth(owner)).expect(409)).body.code).toBe("SHOP_NOT_OPEN");
  });

  it("records a test alert that reached someone as a done recommendation", async () => {
    await request(app.getHttpServer()).post(merchant("/alerts/test")).set(auth(owner)).expect(200);
    expect(itemDone(await readiness(), "alert-test")).toBe(true);
  });

  it("opens once every required item is done — not for a simple member", async () => {
    await prisma.client.shop.update({ where: { id: shopId }, data: { phone: "04 77 00 00 00" } });
    await prisma.client.product.update({ where: { id: products[0].id }, data: { stockQuantity: 0 } });
    expect(itemDone(await readiness(), "products")).toBe(false);
    await prisma.client.product.update({ where: { id: products[0].id }, data: { stockQuantity: 5 } });
    await createTestProduct();
    expect((await readiness()).canOpen).toBe(true);

    await request(app.getHttpServer()).post(merchant("/open")).set(auth(member)).expect(403);
    const opened = await request(app.getHttpServer()).post(merchant("/open")).set(auth(owner)).expect(200);
    expect(opened.body.data).toMatchObject({ isOnline: true, canOpen: true });
    expect(opened.body.data.openedAtIso).not.toBeNull();
    // Opening again changes nothing.
    const again = await request(app.getHttpServer()).post(merchant("/open")).set(auth(owner)).expect(200);
    expect(again.body.data.openedAtIso).toBe(opened.body.data.openedAtIso);

    const shop = await request(app.getHttpServer()).get(`/api/v1/shops/${SHOP}`).expect(200);
    expect(shop.body.data.shop.acceptsOrders).toBe(true);
    await order().expect(201);
  });

  it("pauses new orders while staying listed, then resumes them", async () => {
    const placed = await order().expect(201);
    await request(app.getHttpServer()).post(merchant("/pause")).set(auth(member)).expect(403);
    const paused = await request(app.getHttpServer()).post(merchant("/pause")).set(auth(owner)).expect(200);
    expect(paused.body.data.ordersPausedAtIso).not.toBeNull();

    const list = await request(app.getHttpServer()).get("/api/v1/shops").expect(200);
    expect(list.body.data.shops.find((shop: { slug: string }) => shop.slug === SHOP)).toMatchObject({ acceptsOrders: false });
    const refused = await order().expect(409);
    expect(refused.body.code).toBe("SHOP_PAUSED");
    // The order placed before the pause still goes on.
    await request(app.getHttpServer()).patch(merchant(`/orders/${placed.body.data.id}`)).set(auth(owner)).send({ status: "a-preparer" }).expect(200);

    const resumed = await request(app.getHttpServer()).post(merchant("/resume")).set(auth(owner)).expect(200);
    expect(resumed.body.data.ordersPausedAtIso).toBeNull();
    await order().expect(201);
  });

  /** The 10th product in stock, in the shop's aisle. */
  async function createTestProduct() {
    const base = await prisma.client.product.findUniqueOrThrow({ where: { id: products[0].id }, select: { categoryId: true } });
    await prisma.client.product.create({
      data: { id: createId(), shopId, categoryId: base.categoryId, slug: "produit-extra", name: "Produit extra", packagingLabel: "la pièce", price: 2, stockQuantity: 5 },
    });
  }
});
