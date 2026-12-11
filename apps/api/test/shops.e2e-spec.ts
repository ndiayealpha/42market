import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { createId } from "@paralleldrive/cuid2";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { slugify } from "../src/shops/shops.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { deleteTestUsers } from "./helpers/shop-fixture.js";

const ACTIVE_SLUG = "e2e-shop-active";
const PENDING_SLUG = "e2e-shop-pending";
const APPLICATION_SIRET = "99999999900042";

function applicationBody(overrides: Record<string, unknown> = {}) {
  return {
    managerName: "Awa Koné",
    storeName: "E2E Épicerie Test",
    siret: APPLICATION_SIRET,
    address: "5 place Jean Jaurès",
    city: "Saint-Étienne",
    postalCode: "42000",
    phone: "06 12 34 56 78",
    email: "e2e-merchant-application@example.com",
    specialties: ["afrique-ouest"],
    services: [],
    estimatedReferenceCount: 300,
    plan: "decouverte",
    kbisFileName: "kbis.pdf",
    ...overrides,
  };
}

describe("ShopsController (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let applicant: { userId: string; accessToken: string };
  const applicantEmail = "e2e-shops-applicant@example.com";
  const sentEmails: SentEmail[] = [];

  async function cleanup() {
    await prisma.client.shop.deleteMany({
      where: { OR: [{ slug: { in: [ACTIVE_SLUG, PENDING_SLUG] } }, { slug: { startsWith: "e2e-epicerie-test" } }] },
    });
  }

  beforeAll(async () => {
    const mailerMock: Partial<MailerService> = {
      sendVerificationEmail: async (to, _firstName, token) => {
        sentEmails.push({ to, token, kind: "verify" });
      },
      sendPasswordResetEmail: async () => {},
    };
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailerService)
      .useValue(mailerMock)
      .compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = moduleFixture.get(PrismaService);
    await cleanup();
    await deleteTestUsers(prisma, [applicantEmail]);
    applicant = await registerAndLogin(app, sentEmails, { email: applicantEmail });

    const active = await prisma.client.shop.create({
      data: {
        id: createId(),
        slug: ACTIVE_SLUG,
        name: "E2E Active",
        status: "ACTIVE",
        openedAt: new Date(),
        city: "Saint-Étienne",
        street: "1 rue Test",
        phone: "04 00 00 00 00",
        neighborhood: "Carnot",
        openingHours: { mon: { open: "08:00", close: "19:30" } },
        promoLabel: "-10%",
        promoTone: "DANGER",
        categories: {
          create: [
            { id: createId(), slug: "fruits", label: "Fruits", position: 1 },
            { id: createId(), slug: "bons-plans", label: "Bons plans", variant: "DEALS", position: 0 },
          ],
        },
      },
    });
    await prisma.client.$executeRaw`UPDATE shops SET location = ST_SetSRID(ST_MakePoint(4.3872, 45.4397), 4326) WHERE id = ${active.id}`;
    await prisma.client.shop.create({ data: { id: createId(), slug: PENDING_SLUG, name: "E2E Pending", city: "Saint-Étienne" } });
  });

  afterAll(async () => {
    await cleanup();
    await deleteTestUsers(prisma, [applicantEmail]);
    await app.close();
  });

  it("lists active shops with coordinates and distance, never pending ones", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/shops").expect(200);
    const slugs: string[] = response.body.data.shops.map((shop: { slug: string }) => shop.slug);
    expect(slugs).toContain(ACTIVE_SLUG);
    expect(slugs).not.toContain(PENDING_SLUG);

    const shop = response.body.data.shops.find((entry: { slug: string }) => entry.slug === ACTIVE_SLUG);
    expect(shop.coordinates).toEqual({ latitude: 45.4397, longitude: 4.3872 });
    expect(shop.distanceMeters).toBe(0);
    // The seeded free-text promo and rating are not published: no review system, no merchant screen behind them.
    expect(shop.promo).toBeNull();
    expect(shop).toMatchObject({ rating: 0, reviewCount: 0 });
    expect(shop.openingHours).toEqual({ mon: { open: "08:00", close: "19:30" } });
  });

  it("derives the promo pill from the shop's products actually on sale", async () => {
    const shop = await prisma.client.shop.findUniqueOrThrow({ where: { slug: ACTIVE_SLUG }, include: { categories: true } });
    const categoryId = shop.categories.find((category) => category.slug === "fruits")!.id;
    const base = { shopId: shop.id, categoryId, packagingLabel: "la pièce", stockQuantity: 5 };
    await prisma.client.product.createMany({
      data: [
        { ...base, id: createId(), slug: "promo-a", name: "Promo A", price: 1, compareAtPrice: 2 },
        { ...base, id: createId(), slug: "promo-b", name: "Promo B", price: 1, compareAtPrice: 3 },
        // Not counted: no crossed-out price, a promo that ended, a sold-out one.
        { ...base, id: createId(), slug: "plain", name: "Plain", price: 1 },
        { ...base, id: createId(), slug: "ended", name: "Ended", price: 1, compareAtPrice: 2, promoEndsAt: new Date(Date.now() - 3_600_000) },
        { ...base, id: createId(), slug: "sold-out", name: "Sold out", price: 1, compareAtPrice: 2, stockQuantity: 0 },
      ],
    });
    const list = await request(app.getHttpServer()).get("/api/v1/shops").expect(200);
    expect(list.body.data.shops.find((entry: { slug: string }) => entry.slug === ACTIVE_SLUG).promo).toEqual({ label: "2 produits en promo", icon: null, tone: "danger" });
    const detail = await request(app.getHttpServer()).get(`/api/v1/shops/${ACTIVE_SLUG}`).expect(200);
    expect(detail.body.data.shop.promo.label).toBe("2 produits en promo");
    await prisma.client.product.deleteMany({ where: { shopId: shop.id } });
  });

  it("returns the fiche boutique with its contact block", async () => {
    const response = await request(app.getHttpServer()).get(`/api/v1/shops/${ACTIVE_SLUG}`).expect(200);
    expect(response.body.data.shop).toMatchObject({
      slug: ACTIVE_SLUG,
      phone: "04 00 00 00 00",
      address: { street: "1 rue Test", postalCode: null, city: "Saint-Étienne" },
    });
  });

  it("404s for a pending or unknown shop", async () => {
    await request(app.getHttpServer()).get(`/api/v1/shops/${PENDING_SLUG}`).expect(404);
    const response = await request(app.getHttpServer()).get("/api/v1/shops/nope-not-a-shop").expect(404);
    expect(response.body.code).toBe("SHOP_NOT_FOUND");
  });

  it("returns categories ordered by position", async () => {
    const response = await request(app.getHttpServer()).get(`/api/v1/shops/${ACTIVE_SLUG}/categories`).expect(200);
    expect(response.body.data.categories.map((category: { slug: string; variant: string }) => [category.slug, category.variant])).toEqual([
      ["bons-plans", "deals"],
      ["fruits", "default"],
    ]);
  });

  it("requires an account to create a shop", async () => {
    await request(app.getHttpServer()).post("/api/v1/merchant-applications").send(applicationBody()).expect(401);
  });

  it("creates a pending shop owned by the applicant, with the standard aisles, then rejects the same SIRET", async () => {
    const created = await request(app.getHttpServer()).post("/api/v1/merchant-applications")
      .set("Authorization", `Bearer ${applicant.accessToken}`).send(applicationBody()).expect(201);
    expect(created.body.data.shopSlug).toBe("e2e-epicerie-test");

    const shop = await prisma.client.shop.findUnique({ where: { slug: "e2e-epicerie-test" }, include: { application: true } });
    expect(shop?.status).toBe("PENDING");
    expect(shop?.street).toBe("5 place Jean Jaurès");
    expect(shop?.application?.siret).toBe(APPLICATION_SIRET);

    const owner = await prisma.client.shopMember.findFirst({ where: { shopId: shop?.id, userId: applicant.userId } });
    expect(owner?.role).toBe("OWNER");
    expect(await prisma.client.shopCategory.count({ where: { shopId: shop?.id } })).toBe(8);

    // Found again from the account, as after a logout/login.
    const mine = await request(app.getHttpServer()).get("/api/v1/me/shops").set("Authorization", `Bearer ${applicant.accessToken}`).expect(200);
    expect(mine.body.data.shops).toEqual([expect.objectContaining({ slug: "e2e-epicerie-test", status: "PENDING", role: "OWNER" })]);

    const duplicate = await request(app.getHttpServer()).post("/api/v1/merchant-applications")
      .set("Authorization", `Bearer ${applicant.accessToken}`).send(applicationBody()).expect(409);
    expect(duplicate.body.code).toBe("SIRET_ALREADY_REGISTERED");
  });

  it("suffixes the slug when the store name is already taken", async () => {
    const response = await request(app.getHttpServer())
      .post("/api/v1/merchant-applications")
      .set("Authorization", `Bearer ${applicant.accessToken}`)
      .send(applicationBody({ siret: "99999999900043" }))
      .expect(201);
    expect(response.body.data.shopSlug).toBe("e2e-epicerie-test-2");
  });

  it("rejects an invalid application", async () => {
    const response = await request(app.getHttpServer())
      .post("/api/v1/merchant-applications")
      .set("Authorization", `Bearer ${applicant.accessToken}`)
      .send(applicationBody({ siret: "123", postalCode: "ABCDE" }))
      .expect(400);
    const fields = response.body.fieldErrors.map((error: { field: string }) => error.field);
    expect(fields).toEqual(expect.arrayContaining(["siret", "postalCode"]));
  });
});

describe("slugify", () => {
  it("strips accents and punctuation", () => {
    expect(slugify("Épicerie du Monde !")).toBe("epicerie-du-monde");
    expect(slugify("  Saveurs d'Afrique ")).toBe("saveurs-d-afrique");
  });
});
