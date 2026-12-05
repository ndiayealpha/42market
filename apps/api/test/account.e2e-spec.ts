import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";

describe("AccountController (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let userA: { userId: string; accessToken: string };
  const email = "e2e-account@example.com";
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
    await prisma.client.user.deleteMany({ where: { email } });

    userA = await registerAndLogin(app, sentEmails, { email });
  });

  afterAll(async () => {
    await prisma.client.user.deleteMany({ where: { email } });
    await app.close();
  });

  it("rejects an unauthenticated request", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/account/settings");
    expect(response.status).toBe(401);
  });

  it("returns the real email and default notification preferences", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/account/settings").set("Authorization", `Bearer ${userA.accessToken}`);
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      email,
      isPhoneVerified: false,
      notificationPreferences: { emailOnOrderReady: true, webPushEnabled: false, terroirNewsletter: false },
    });
  });

  it("persists updated notification preferences", async () => {
    const update = await request(app.getHttpServer())
      .patch("/api/v1/account/notification-preferences")
      .set("Authorization", `Bearer ${userA.accessToken}`)
      .send({ emailOnOrderReady: false, webPushEnabled: true, terroirNewsletter: true });
    expect(update.status).toBe(200);
    expect(update.body.data).toEqual({ emailOnOrderReady: false, webPushEnabled: true, terroirNewsletter: true });

    const settings = await request(app.getHttpServer()).get("/api/v1/account/settings").set("Authorization", `Bearer ${userA.accessToken}`);
    expect(settings.body.data.notificationPreferences).toEqual({ emailOnOrderReady: false, webPushEnabled: true, terroirNewsletter: true });
  });

  it("rejects a malformed preferences body", async () => {
    const response = await request(app.getHttpServer())
      .patch("/api/v1/account/notification-preferences")
      .set("Authorization", `Bearer ${userA.accessToken}`)
      .send({ emailOnOrderReady: "not-a-boolean" });
    expect(response.status).toBe(400);
  });
});
