import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";

describe("FavoritesController (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let userA: { userId: string; accessToken: string };
  let userB: { userId: string; accessToken: string };
  const emailA = "e2e-favorites-a@example.com";
  const emailB = "e2e-favorites-b@example.com";
  const sentEmails: SentEmail[] = [];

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
    await prisma.client.user.deleteMany({ where: { email: { in: [emailA, emailB] } } });

    userA = await registerAndLogin(app, sentEmails, { email: emailA });
    userB = await registerAndLogin(app, sentEmails, { email: emailB });
  });

  afterAll(async () => {
    await prisma.client.user.deleteMany({ where: { email: { in: [emailA, emailB] } } });
    await app.close();
  });

  it("starts with no favorites", async () => {
    const response = await request(app.getHttpServer())
      .get("/api/v1/favorites")
      .query({ kind: "product" })
      .set("Authorization", `Bearer ${userA.accessToken}`);
    expect(response.body.data).toEqual({ itemIds: [] });
  });

  it("adds and removes a favorite, per kind", async () => {
    await request(app.getHttpServer())
      .put("/api/v1/favorites/product/fav-attieke-garba")
      .set("Authorization", `Bearer ${userA.accessToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .put("/api/v1/favorites/store/loirivoire")
      .set("Authorization", `Bearer ${userA.accessToken}`)
      .expect(200);

    const products = await request(app.getHttpServer())
      .get("/api/v1/favorites")
      .query({ kind: "product" })
      .set("Authorization", `Bearer ${userA.accessToken}`);
    expect(products.body.data.itemIds).toEqual(["fav-attieke-garba"]);

    const stores = await request(app.getHttpServer())
      .get("/api/v1/favorites")
      .query({ kind: "store" })
      .set("Authorization", `Bearer ${userA.accessToken}`);
    expect(stores.body.data.itemIds).toEqual(["loirivoire"]);

    await request(app.getHttpServer())
      .delete("/api/v1/favorites/product/fav-attieke-garba")
      .set("Authorization", `Bearer ${userA.accessToken}`)
      .expect(200);

    const afterRemove = await request(app.getHttpServer())
      .get("/api/v1/favorites")
      .query({ kind: "product" })
      .set("Authorization", `Bearer ${userA.accessToken}`);
    expect(afterRemove.body.data.itemIds).toEqual([]);
  });

  it("is isolated per user", async () => {
    await request(app.getHttpServer())
      .put("/api/v1/favorites/product/fav-chips-plantain-salees")
      .set("Authorization", `Bearer ${userA.accessToken}`)
      .expect(200);

    const userBFavorites = await request(app.getHttpServer())
      .get("/api/v1/favorites")
      .query({ kind: "product" })
      .set("Authorization", `Bearer ${userB.accessToken}`);
    expect(userBFavorites.body.data.itemIds).toEqual([]);
  });

  it("rejects an invalid favorite kind", async () => {
    const response = await request(app.getHttpServer())
      .get("/api/v1/favorites")
      .query({ kind: "not-a-kind" })
      .set("Authorization", `Bearer ${userA.accessToken}`);
    expect(response.status).toBe(400);
  });
});
