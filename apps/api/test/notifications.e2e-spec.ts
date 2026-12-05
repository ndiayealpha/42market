import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { createId } from "@paralleldrive/cuid2";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";

const FIXTURE_COUNT = 3;

describe("NotificationsController (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let userA: { userId: string; accessToken: string };
  let userB: { userId: string; accessToken: string };
  const emailA = "e2e-notifications-a@example.com";
  const emailB = "e2e-notifications-b@example.com";
  const emailC = "e2e-notifications-c@example.com";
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
    await prisma.client.user.deleteMany({ where: { email: { in: [emailA, emailB, emailC] } } });

    userA = await registerAndLogin(app, sentEmails, { email: emailA });
    userB = await registerAndLogin(app, sentEmails, { email: emailB });

    // Notifications come from real events (e.g. an order marked ready) —
    // this suite inserts its own instead of relying on registration.
    for (const userId of [userA.userId, userB.userId]) {
      await prisma.client.notification.createMany({
        data: Array.from({ length: FIXTURE_COUNT }, (_, index) => ({
          id: createId(),
          userId,
          type: "pickup-reminder",
          payload: { title: `Commande ${index} prête`, description: "Test", storeName: "Test", orderReference: `CMD-${index}`, href: "/main/commandes" },
        })),
      });
    }
  });

  afterAll(async () => {
    await prisma.client.user.deleteMany({ where: { email: { in: [emailA, emailB, emailC] } } });
    await app.close();
  });

  it("never seeds fabricated notifications at registration", async () => {
    const fresh = await registerAndLogin(app, sentEmails, { email: emailC });
    const counts = await request(app.getHttpServer()).get("/api/v1/notifications/counts").set("Authorization", `Bearer ${fresh.accessToken}`);
    expect(counts.body.data.total).toBe(0);
  });

  it("lists the user's notifications, all unread", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/notifications").set("Authorization", `Bearer ${userA.accessToken}`);
    expect(response.body.data.totalCount).toBe(FIXTURE_COUNT);
    expect(response.body.data.notifications.every((n: { isRead: boolean }) => !n.isRead)).toBe(true);
  });

  it("filters by unread status and reports counts", async () => {
    const counts = await request(app.getHttpServer()).get("/api/v1/notifications/counts").set("Authorization", `Bearer ${userA.accessToken}`);
    expect(counts.body.data.total).toBe(FIXTURE_COUNT);
    expect(counts.body.data.unread).toBe(FIXTURE_COUNT);
  });

  it("marks a single notification as read", async () => {
    const list = await request(app.getHttpServer()).get("/api/v1/notifications").set("Authorization", `Bearer ${userA.accessToken}`);
    const id: string = list.body.data.notifications[0].id;

    await request(app.getHttpServer()).post(`/api/v1/notifications/${id}/read`).set("Authorization", `Bearer ${userA.accessToken}`).expect(200);

    const counts = await request(app.getHttpServer()).get("/api/v1/notifications/counts").set("Authorization", `Bearer ${userA.accessToken}`);
    expect(counts.body.data.unread).toBe(FIXTURE_COUNT - 1);
  });

  it("rejects marking another user's notification as read", async () => {
    const list = await request(app.getHttpServer()).get("/api/v1/notifications").set("Authorization", `Bearer ${userA.accessToken}`);
    const id: string = list.body.data.notifications[0].id;

    const response = await request(app.getHttpServer())
      .post(`/api/v1/notifications/${id}/read`)
      .set("Authorization", `Bearer ${userB.accessToken}`);
    expect(response.status).toBe(404);
  });

  it("marks every notification as read", async () => {
    await request(app.getHttpServer()).post("/api/v1/notifications/read-all").set("Authorization", `Bearer ${userA.accessToken}`).expect(200);

    const counts = await request(app.getHttpServer()).get("/api/v1/notifications/counts").set("Authorization", `Bearer ${userA.accessToken}`);
    expect(counts.body.data.unread).toBe(0);
  });

  it("is isolated per user", async () => {
    const counts = await request(app.getHttpServer()).get("/api/v1/notifications/counts").set("Authorization", `Bearer ${userB.accessToken}`);
    expect(counts.body.data.unread).toBe(FIXTURE_COUNT);
  });
});
