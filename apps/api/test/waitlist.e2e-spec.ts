import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { GeocodingService } from "../src/admin/geocoding.service.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { deleteTestUsers } from "./helpers/shop-fixture.js";

const POSTAL = "99001";
const OTHER_POSTAL = "99002";

/** "Pas d'épicerie près de chez moi": public, double opt-in, counted per postal code for the team. */
describe("Waitlist & place search (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentEmails: SentEmail[] = [];
  const confirmations: Array<{ to: string; confirmPath: string; unsubscribePath: string; role: string }> = [];
  const searched: string[] = [];
  const adminEmail = "e2e-waitlist-admin@example.com";
  let admin: { userId: string; accessToken: string };

  const tokenOf = (path: string) => new URL(path, "http://x").searchParams.get("token")!;
  const join = (body: Record<string, unknown>) =>
    request(app.getHttpServer())
      .post("/api/v1/waitlist")
      .send({ postalCode: POSTAL, city: "Testville", latitude: 45.5, longitude: 4.4, role: "CUSTOMER", consent: true, ...body });
  const cleanup = () => prisma.client.waitlistEntry.deleteMany({ where: { postalCode: { in: [POSTAL, OTHER_POSTAL] } } });

  beforeAll(async () => {
    const mailerMock: Partial<MailerService> = {
      sendVerificationEmail: async (to, _firstName, token) => {
        sentEmails.push({ to, token, kind: "verify" });
      },
      sendPasswordResetEmail: async () => {},
      sendWaitlistConfirmation: async (to, input) => {
        confirmations.push({ to, ...input });
      },
    };
    const geocoding: Partial<GeocodingService> = {
      searchPlaces: async (query) => {
        searched.push(query);
        return [{ label: "Testville (99001)", postalCode: POSTAL, city: "Testville", latitude: 45.5, longitude: 4.4 }];
      },
    };
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailerService)
      .useValue(mailerMock)
      .overrideProvider(GeocodingService)
      .useValue(geocoding)
      .compile();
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

  it("searches places without an account, and refuses a one-letter query", async () => {
    const found = await request(app.getHttpServer()).get("/api/v1/geo/search?q=testv").expect(200);
    expect(found.body.data.places).toEqual([{ label: "Testville (99001)", postalCode: POSTAL, city: "Testville", latitude: 45.5, longitude: 4.4 }]);
    expect(searched).toEqual(["testv"]);
    await request(app.getHttpServer()).get("/api/v1/geo/search?q=t").expect(400);
  });

  it("refuses a request without consent, or placed outside France", async () => {
    await join({ email: "e2e-waitlist-a@example.com", consent: false }).expect(400);
    await join({ email: "e2e-waitlist-a@example.com", latitude: 60 }).expect(400);
    expect(confirmations).toHaveLength(0);
  });

  it("counts an entry only once its e-mail is confirmed, and lets the person unsubscribe", async () => {
    await join({ email: "E2E-Waitlist-A@example.com" }).expect(202);
    expect(confirmations).toHaveLength(1);
    expect(confirmations[0]).toMatchObject({ to: "e2e-waitlist-a@example.com", role: "CUSTOMER" });

    const areaOf = async () => (await request(app.getHttpServer()).get("/api/v1/admin/waitlist").set({ Authorization: `Bearer ${admin.accessToken}` }).expect(200)).body.data;
    expect((await areaOf()).areas.find((area: { postalCode: string }) => area.postalCode === POSTAL)).toBeUndefined();

    // Submitting again right away sends no second e-mail.
    await join({ email: "e2e-waitlist-a@example.com" }).expect(202);
    expect(confirmations).toHaveLength(1);

    const confirmed = await request(app.getHttpServer()).post("/api/v1/waitlist/confirm").send({ token: tokenOf(confirmations[0].confirmPath) }).expect(200);
    expect(confirmed.body.data).toMatchObject({ city: "Testville", postalCode: POSTAL });
    // A link works once.
    expect((await request(app.getHttpServer()).post("/api/v1/waitlist/confirm").send({ token: tokenOf(confirmations[0].confirmPath) }).expect(400)).body.code).toBe("WAITLIST_LINK_INVALID");

    // Already confirmed: same answer, no e-mail — nothing tells a stranger the address is listed.
    await join({ email: "e2e-waitlist-a@example.com", role: "CUSTOMER" }).expect(202);
    expect(confirmations).toHaveLength(1);

    await join({ email: "e2e-waitlist-b@example.com", role: "MERCHANT" }).expect(202);
    await request(app.getHttpServer()).post("/api/v1/waitlist/confirm").send({ token: tokenOf(confirmations[1].confirmPath) }).expect(200);
    await join({ email: "e2e-waitlist-c@example.com", postalCode: OTHER_POSTAL }).expect(202);

    const data = await areaOf();
    expect(data.areas.find((area: { postalCode: string }) => area.postalCode === POSTAL)).toMatchObject({ city: "Testville", customers: 1, merchants: 1 });
    expect(data.areas.find((area: { postalCode: string }) => area.postalCode === OTHER_POSTAL)).toBeUndefined();
    expect(data.unconfirmedCount).toBeGreaterThanOrEqual(1);

    const csv = await request(app.getHttpServer()).get("/api/v1/admin/waitlist.csv").set({ Authorization: `Bearer ${admin.accessToken}` }).expect(200);
    expect(csv.headers["content-type"]).toContain("text/csv");
    expect(csv.text).toContain('"e2e-waitlist-a@example.com","client","99001","Testville"');
    expect(csv.text).toContain('"e2e-waitlist-b@example.com","epicier","99001"');
    expect(csv.text).not.toContain("e2e-waitlist-c@example.com");

    await request(app.getHttpServer()).post("/api/v1/waitlist/unsubscribe").send({ token: tokenOf(confirmations[0].unsubscribePath) }).expect(200);
    await request(app.getHttpServer()).post("/api/v1/waitlist/unsubscribe").send({ token: tokenOf(confirmations[0].unsubscribePath) }).expect(200);
    expect((await areaOf()).areas.find((area: { postalCode: string }) => area.postalCode === POSTAL)).toMatchObject({ customers: 0, merchants: 1 });
  });

  it("keeps the admin views for the team only", async () => {
    await request(app.getHttpServer()).get("/api/v1/admin/waitlist").expect(401);
    await request(app.getHttpServer()).get("/api/v1/admin/waitlist.csv").expect(401);
  });
});
