import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";

describe("CartController (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let accessToken: string;
  const email = "e2e-cart@example.com";
  const sentEmails: SentEmail[] = [];

  const line = {
    id: "line-1",
    productId: "fav-attieke-garba",
    name: "Attiéké frais",
    packagingLabel: "500g",
    quantity: 2,
    unitPrice: 3.5,
    image: { alt: "Attiéké" },
  };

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
    await prisma.client.user.deleteMany({ where: { email } });

    ({ accessToken } = await registerAndLogin(app, sentEmails, { email }));
  });

  afterAll(async () => {
    await prisma.client.user.deleteMany({ where: { email } });
    await app.close();
  });

  it("starts empty", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/cart").set("Authorization", `Bearer ${accessToken}`);
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ storeSlug: null, storeName: null, lines: [] });
  });

  it("rejects an unauthenticated request", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/cart");
    expect(response.status).toBe(401);
  });

  it("replaces the cart and persists it", async () => {
    const put = await request(app.getHttpServer())
      .put("/api/v1/cart")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ storeSlug: "loirivoire", storeName: "LoirIvoire", lines: [line] });
    expect(put.status).toBe(200);

    const get = await request(app.getHttpServer()).get("/api/v1/cart").set("Authorization", `Bearer ${accessToken}`);
    expect(get.body.data).toEqual({ storeSlug: "loirivoire", storeName: "LoirIvoire", lines: [line] });
  });

  it("rejects a malformed cart body", async () => {
    const response = await request(app.getHttpServer())
      .put("/api/v1/cart")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ storeSlug: "loirivoire", storeName: "LoirIvoire", lines: [{ id: "bad" }] });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
  });

  it("clears the cart", async () => {
    const del = await request(app.getHttpServer()).delete("/api/v1/cart").set("Authorization", `Bearer ${accessToken}`);
    expect(del.status).toBe(200);

    const get = await request(app.getHttpServer()).get("/api/v1/cart").set("Authorization", `Bearer ${accessToken}`);
    expect(get.body.data).toEqual({ storeSlug: null, storeName: null, lines: [] });
  });
});
