import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import type { ContactRequestEmail } from "../src/auth/mailer.templates.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { createTestShop, deleteTestShop } from "./helpers/shop-fixture.js";

const SHOP_SLUG = "e2e-contact-shop";
const MARKER = "e2e-contact-marker";

function body(overrides: Record<string, unknown> = {}) {
  return {
    fullName: "Awa Koné",
    phone: "06 12 34 56 78",
    motif: "produit-introuvable",
    message: `Je ne trouve plus le gari blanc. ${MARKER}`,
    ...overrides,
  };
}

// The route is throttled at 5 calls/min — this suite stays under it.
describe("ContactController (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentEmails: ContactRequestEmail[] = [];
  let smtpUp = true;

  async function cleanup() {
    await prisma.client.contactRequest.deleteMany({ where: { message: { contains: MARKER } } });
    await deleteTestShop(prisma, SHOP_SLUG);
  }

  beforeAll(async () => {
    const mailerMock: Partial<MailerService> = {
      sendVerificationEmail: async () => {},
      sendPasswordResetEmail: async () => {},
      sendContactRequest: async (email) => {
        if (!smtpUp) return false;
        sentEmails.push(email);
        return true;
      },
    };
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailerService)
      .useValue(mailerMock)
      .compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = moduleFixture.get(PrismaService);
    await cleanup();
    await createTestShop(prisma, { slug: SHOP_SLUG });
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it("saves the message (linked to the chosen shop) and emails the team", async () => {
    const response = await request(app.getHttpServer())
      .post("/api/v1/contact-requests")
      .send(body({ storeSlug: SHOP_SLUG }))
      .expect(201);

    const saved = await prisma.client.contactRequest.findUniqueOrThrow({ where: { id: response.body.data.id }, include: { shop: true } });
    expect(saved).toMatchObject({ fullName: "Awa Koné", motif: "PRODUIT_INTROUVABLE", status: "NEW", handledAt: null });
    expect(saved.shop?.slug).toBe(SHOP_SLUG);

    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]).toMatchObject({ id: saved.id, motifLabel: "Produit introuvable", phone: "06 12 34 56 78" });
    expect(sentEmails[0].shopName).not.toBeNull();
  });

  it("keeps the message when the email can't be sent", async () => {
    smtpUp = false;
    try {
      const response = await request(app.getHttpServer()).post("/api/v1/contact-requests").send(body({ motif: "autre" })).expect(201);
      const saved = await prisma.client.contactRequest.findUnique({ where: { id: response.body.data.id } });
      expect(saved).toMatchObject({ motif: "AUTRE", shopId: null });
    } finally {
      smtpUp = true;
    }
  });

  it("rejects an unknown shop without saving anything", async () => {
    const before = await prisma.client.contactRequest.count({ where: { message: { contains: MARKER } } });
    const response = await request(app.getHttpServer())
      .post("/api/v1/contact-requests")
      .send(body({ storeSlug: "e2e-contact-nope" }))
      .expect(400);
    expect(response.body.code).toBe("SHOP_NOT_FOUND");
    expect(await prisma.client.contactRequest.count({ where: { message: { contains: MARKER } } })).toBe(before);
  });

  it("validates the fields (phone, message length)", async () => {
    const response = await request(app.getHttpServer())
      .post("/api/v1/contact-requests")
      .send(body({ phone: "12", message: "court" }))
      .expect(400);
    const fields = (response.body.fieldErrors as Array<{ field: string }>).map((error) => error.field);
    expect(fields).toEqual(expect.arrayContaining(["phone", "message"]));
  });
});
