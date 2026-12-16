import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { deleteTestUsers } from "./helpers/shop-fixture.js";

const EMAIL = "e2e-newsletter-a@example.com";

/** Footer "Newsletter Bons Plans": public, double opt-in, read and exported by the team. */
describe("Newsletter (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentEmails: SentEmail[] = [];
  const confirmations: Array<{ to: string; confirmPath: string; unsubscribePath: string }> = [];
  const adminEmail = "e2e-newsletter-admin@example.com";
  let admin: { userId: string; accessToken: string };

  const tokenOf = (path: string) => new URL(path, "http://x").searchParams.get("token")!;
  const subscribe = (email: string) => request(app.getHttpServer()).post("/api/v1/newsletter").send({ email });
  const cleanup = () => prisma.client.newsletterSubscriber.deleteMany({ where: { email: { startsWith: "e2e-newsletter-" } } });

  beforeAll(async () => {
    const mailerMock: Partial<MailerService> = {
      sendVerificationEmail: async (to, _firstName, token) => {
        sentEmails.push({ to, token, kind: "verify" });
      },
      sendPasswordResetEmail: async () => {},
      sendNewsletterConfirmation: async (to, input) => {
        confirmations.push({ to, ...input });
      },
    };
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(MailerService).useValue(mailerMock).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = moduleFixture.get(PrismaService);
    await cleanup();
    await deleteTestUsers(prisma, [adminEmail]);
    admin = await registerAndLogin(app, sentEmails, { email: adminEmail });
    await prisma.client.user.update({ where: { id: admin.userId }, data: { role: "ADMIN" } });
  });

  afterAll(async () => {
    await cleanup();
    await deleteTestUsers(prisma, [adminEmail]);
    await app.close();
  });

  it("refuses an invalid address without sending anything", async () => {
    await subscribe("pas-un-email").expect(400);
    expect(confirmations).toHaveLength(0);
  });

  it("counts an address only once confirmed, then lets it unsubscribe", async () => {
    await subscribe(`  ${EMAIL.toUpperCase()} `).expect(202);
    expect(confirmations).toHaveLength(1);
    expect(confirmations[0]!.to).toBe(EMAIL);

    const auth = { Authorization: `Bearer ${admin.accessToken}` };
    const before = await request(app.getHttpServer()).get("/api/v1/admin/newsletter").set(auth).expect(200);
    expect(before.body.data.subscribers.some((row: { email: string }) => row.email === EMAIL)).toBe(false);

    // A second click right away sends no second e-mail and says the same thing.
    await subscribe(EMAIL).expect(202);
    expect(confirmations).toHaveLength(1);

    await request(app.getHttpServer()).post("/api/v1/newsletter/confirm").send({ token: tokenOf(confirmations[0]!.confirmPath) }).expect(200);
    await request(app.getHttpServer()).post("/api/v1/newsletter/confirm").send({ token: tokenOf(confirmations[0]!.confirmPath) }).expect(400);

    const after = await request(app.getHttpServer()).get("/api/v1/admin/newsletter").set(auth).expect(200);
    expect(after.body.data.subscribers.find((row: { email: string }) => row.email === EMAIL)).toMatchObject({ email: EMAIL, source: "footer", unsubscribedAtIso: null });
    const csv = await request(app.getHttpServer()).get("/api/v1/admin/newsletter.csv").set(auth).expect(200);
    expect(csv.text).toContain(EMAIL);

    // Already confirmed: no new e-mail.
    await subscribe(EMAIL).expect(202);
    expect(confirmations).toHaveLength(1);

    await request(app.getHttpServer()).post("/api/v1/newsletter/unsubscribe").send({ token: tokenOf(confirmations[0]!.unsubscribePath) }).expect(200);
    const csvAfter = await request(app.getHttpServer()).get("/api/v1/admin/newsletter.csv").set(auth).expect(200);
    expect(csvAfter.text).not.toContain(EMAIL);
  });

  it("keeps the list for the team only", async () => {
    await request(app.getHttpServer()).get("/api/v1/admin/newsletter").expect(401);
    const customer = await registerAndLogin(app, sentEmails, { email: "e2e-newsletter-customer@example.com" });
    try {
      await request(app.getHttpServer()).get("/api/v1/admin/newsletter").set({ Authorization: `Bearer ${customer.accessToken}` }).expect(404);
    } finally {
      await deleteTestUsers(prisma, ["e2e-newsletter-customer@example.com"]);
    }
  });
});
