import {
  adminApplicationSchema,
  adminContactRequestSchema,
  adminSummarySchema,
  invitationPreviewSchema,
  teamSchema,
} from "@42markets/contracts";
import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";
import { z } from "zod";

import { type GeocodedPoint, GeocodingService } from "../src/admin/geocoding.service.js";
import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { SiretRegistryService } from "../src/shops/siret-registry.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { deleteTestShop, deleteTestUsers } from "./helpers/shop-fixture.js";

// Smallest valid files of each kind (only the first bytes are checked).
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
const PDF = Buffer.from("%PDF-1.4\n% test\n");

// Valid check digits (Luhn); the register is faked below.
const SIRET = "99999999900017";
const SIRET_2 = "99999999900025";

function expectContract(schema: z.ZodType, data: unknown): void {
  const result = schema.safeParse(data);
  if (!result.success) throw new Error(z.prettifyError(result.error));
}

/** Lot 4: the platform team reviews applications and contact messages; shops upload photos and build their team. */
describe("Admin, uploads & team (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentEmails: SentEmail[] = [];
  const notices: Array<{ kind: string; to: string; token?: string }> = [];
  /** What the fake geocoder answers next (null = address not found). */
  const geocodeAnswers: Array<GeocodedPoint | null> = [];
  const geocode = async () => geocodeAnswers.shift() ?? null;
  const emails = {
    admin: "e2e-admin@example.com",
    applicant: "e2e-admin-applicant@example.com",
    applicant2: "e2e-admin-applicant2@example.com",
    manager: "e2e-admin-manager@example.com",
    member: "e2e-admin-member@example.com",
    stranger: "e2e-admin-stranger@example.com",
  };
  let admin: { userId: string; accessToken: string };
  let applicant: { userId: string; accessToken: string };
  let stranger: { userId: string; accessToken: string };
  const shopSlugs: string[] = [];

  const auth = (user: { accessToken: string }) => ({ Authorization: `Bearer ${user.accessToken}` });

  async function apply(user: { accessToken: string }, siret: string, storeName: string) {
    const upload = await request(app.getHttpServer()).post("/api/v1/uploads/kbis").set(auth(user)).attach("file", PDF, "kbis.pdf").expect(201);
    const response = await request(app.getHttpServer())
      .post("/api/v1/merchant-applications")
      .set(auth(user))
      .send({
        managerName: "Awa Diallo",
        storeName,
        siret,
        address: "12 rue de la République",
        city: "Saint-Étienne",
        postalCode: "42000",
        phone: "0612345678",
        email: "contact@epicerie-test.fr",
        specialties: ["afrique-ouest"],
        services: [],
        estimatedReferenceCount: 120,
        plan: "pro",
        kbisFileName: "kbis.pdf",
        kbisStorageKey: upload.body.data.key,
      })
      .expect(201);
    shopSlugs.push(response.body.data.shopSlug);
    return response.body.data as { id: string; shopSlug: string };
  }

  beforeAll(async () => {
    const mailerMock: Partial<MailerService> = {
      sendVerificationEmail: async (to, _firstName, token) => {
        sentEmails.push({ to, token, kind: "verify" });
      },
      sendPasswordResetEmail: async () => {},
      sendContactRequest: async () => true,
      sendApplicationApprovedEmail: async (to) => void notices.push({ kind: "approved", to }),
      sendApplicationRejectedEmail: async (to) => void notices.push({ kind: "rejected", to }),
      sendShopInvitationEmail: async (to, _shop, _inviter, _role, token) => void notices.push({ kind: "invitation", to, token }),
    };
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailerService)
      .useValue(mailerMock)
      .overrideProvider(GeocodingService)
      .useValue({ geocode })
      .overrideProvider(SiretRegistryService)
      .useValue({ check: async () => ({ status: "active", name: "E2E", postalCode: null, city: null }) })
      .compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = moduleFixture.get(PrismaService);

    await prisma.client.merchantApplication.deleteMany({ where: { siret: { in: [SIRET, SIRET_2] } } });
    await deleteTestUsers(prisma, Object.values(emails));
    admin = await registerAndLogin(app, sentEmails, { email: emails.admin });
    await prisma.client.user.update({ where: { id: admin.userId }, data: { role: "ADMIN" } });
    applicant = await registerAndLogin(app, sentEmails, { email: emails.applicant, firstName: "Awa" });
    stranger = await registerAndLogin(app, sentEmails, { email: emails.stranger });
  });

  afterAll(async () => {
    for (const slug of shopSlugs) await deleteTestShop(prisma, slug);
    await deleteTestUsers(prisma, Object.values(emails));
    await app.close();
  });

  describe("access", () => {
    it("hides the admin area from everyone but the platform team", async () => {
      await request(app.getHttpServer()).get("/api/v1/admin/summary").expect(401);
      await request(app.getHttpServer()).get("/api/v1/admin/summary").set(auth(stranger)).expect(404);
      const summary = await request(app.getHttpServer()).get("/api/v1/admin/summary").set(auth(admin)).expect(200);
      expectContract(adminSummarySchema, summary.body.data);
    });
  });

  describe("uploads", () => {
    it("refuses a file whose content isn't what it claims", async () => {
      const fake = await request(app.getHttpServer()).post("/api/v1/uploads/kbis").set(auth(applicant)).attach("file", Buffer.from("MZ not a pdf"), { filename: "kbis.pdf", contentType: "application/pdf" });
      expect(fake.status).toBe(400);
      expect(fake.body.code).toBe("FILE_TYPE_NOT_ALLOWED");
      await request(app.getHttpServer()).post("/api/v1/uploads/kbis").attach("file", PDF, "kbis.pdf").expect(401);
    });

    it("won't attach someone else's Kbis to an application", async () => {
      const upload = await request(app.getHttpServer()).post("/api/v1/uploads/kbis").set(auth(stranger)).attach("file", PDF, "kbis.pdf").expect(201);
      const response = await request(app.getHttpServer())
        .post("/api/v1/merchant-applications")
        .set(auth(applicant))
        .send({
          managerName: "Awa Diallo",
          storeName: "Vol de Kbis",
          siret: SIRET_2,
          address: "12 rue de la République",
          city: "Saint-Étienne",
          postalCode: "42000",
          phone: "0612345678",
          email: "contact@epicerie-test.fr",
          specialties: [],
          services: [],
          estimatedReferenceCount: 1,
          plan: "pro",
          kbisFileName: "kbis.pdf",
          kbisStorageKey: upload.body.data.key,
        });
      expect(response.status).toBe(400);
      expect(response.body.code).toBe("KBIS_INVALID");
    });
  });

  describe("shop applications", () => {
    it("approves an application: geocoded, owner e-mailed, Kbis readable by the team only — online only once the owner opens it", async () => {
      const application = await apply(applicant, SIRET, "Épicerie Test Admin");
      const pending = await request(app.getHttpServer()).get("/api/v1/admin/applications?status=PENDING").set(auth(admin)).expect(200);
      const row = pending.body.data.applications.find((candidate: { shop: { slug: string } }) => candidate.shop.slug === application.shopSlug);
      expectContract(adminApplicationSchema, row);
      expect(row).toMatchObject({ status: "PENDING", hasKbisFile: true, shop: { status: "PENDING", hasLocation: false } });
      // The applicant's phone becomes the shop's counter phone (checkout needs it).
      expect(await prisma.client.shop.findUniqueOrThrow({ where: { slug: application.shopSlug }, select: { phone: true } })).toEqual({ phone: "0612345678" });

      const kbis = await request(app.getHttpServer()).get(`/api/v1/admin/applications/${row.id}/kbis`).set(auth(admin)).expect(200);
      expect(kbis.headers["content-type"]).toContain("application/pdf");
      await request(app.getHttpServer()).get(`/api/v1/admin/applications/${row.id}/kbis`).set(auth(applicant)).expect(404);

      // Address not found → the team is asked for coordinates, nothing changes.
      geocodeAnswers.push(null);
      const notFound = await request(app.getHttpServer()).post(`/api/v1/admin/applications/${row.id}/approve`).set(auth(admin)).send({});
      expect(notFound.status).toBe(422);
      expect(notFound.body.code).toBe("GEOCODING_FAILED");

      geocodeAnswers.push({ latitude: 45.4397, longitude: 4.3872, score: 0.92, label: "12 Rue de la République 42000 Saint-Étienne" });
      const approved = await request(app.getHttpServer()).post(`/api/v1/admin/applications/${row.id}/approve`).set(auth(admin)).send({}).expect(200);
      expect(approved.body.data).toMatchObject({ status: "APPROVED", shop: { status: "ACTIVE", hasLocation: true } });
      expect(notices).toContainEqual({ kind: "approved", to: "contact@epicerie-test.fr" });

      // Approved is not online: the owner still has the readiness checklist to complete, then opens the shop.
      expect(approved.body.data.readiness).toMatchObject({ isOnline: false, canOpen: false, openedAtIso: null });
      const done = (key: string) => approved.body.data.readiness.items.find((item: { key: string }) => item.key === key).done;
      expect([done("approved"), done("location"), done("phone"), done("products")]).toEqual([true, true, true, false]);
      await request(app.getHttpServer()).get(`/api/v1/shops/${application.shopSlug}`).expect(404);
      await request(app.getHttpServer()).post(`/api/v1/admin/applications/${row.id}/reject`).set(auth(admin)).send({ reason: "Trop tard pour refuser." }).expect(409);
    });

    it("rejects an application with a reason: the shop stays offline", async () => {
      const applicant2 = await registerAndLogin(app, sentEmails, { email: emails.applicant2 });
      const application = await apply(applicant2, SIRET_2, "Épicerie Refusée");
      const pending = await request(app.getHttpServer()).get("/api/v1/admin/applications").set(auth(admin)).expect(200);
      const row = pending.body.data.applications.find((candidate: { shop: { slug: string } }) => candidate.shop.slug === application.shopSlug);

      await request(app.getHttpServer()).post(`/api/v1/admin/applications/${row.id}/reject`).set(auth(admin)).send({ reason: "court" }).expect(400);
      const rejected = await request(app.getHttpServer()).post(`/api/v1/admin/applications/${row.id}/reject`).set(auth(admin)).send({ reason: "Le Kbis fourni est illisible." }).expect(200);
      expect(rejected.body.data).toMatchObject({ status: "REJECTED", rejectionReason: "Le Kbis fourni est illisible.", shop: { status: "SUSPENDED" } });
      expect(notices).toContainEqual({ kind: "rejected", to: "contact@epicerie-test.fr" });
      await request(app.getHttpServer()).get(`/api/v1/shops/${application.shopSlug}`).expect(404);
    });
  });

  describe("contact messages", () => {
    it("lists new messages and marks them handled", async () => {
      const sent = await request(app.getHttpServer())
        .post("/api/v1/contact-requests")
        .send({ fullName: "Jean Test", phone: "0612345678", motif: "probleme", message: "Message de test pour l'espace admin." })
        .expect(201);
      // Oldest first, paged: the message just sent is the last row of the last page.
      const first = await request(app.getHttpServer()).get("/api/v1/admin/contact-requests?status=NEW&limit=1").set(auth(admin)).expect(200);
      const totalCount: number = first.body.data.totalCount;
      expect(first.body.data.nextCursor).toBe(totalCount > 1 ? 1 : null);
      const list = await request(app.getHttpServer()).get(`/api/v1/admin/contact-requests?status=NEW&cursor=${totalCount - 1}&limit=1`).set(auth(admin)).expect(200);
      expect(list.body.data.nextCursor).toBeNull();
      const message = list.body.data.requests.find((candidate: { id: string }) => candidate.id === sent.body.data.id);
      expectContract(adminContactRequestSchema, message);
      expect(message).toMatchObject({ motif: "probleme", status: "NEW" });

      const handled = await request(app.getHttpServer()).patch(`/api/v1/admin/contact-requests/${sent.body.data.id}`).set(auth(admin)).send({ status: "HANDLED" }).expect(200);
      expect(handled.body.data.handledAtIso).not.toBeNull();
      await prisma.client.contactRequest.delete({ where: { id: sent.body.data.id } });
    });
  });

  describe("shop photos and team", () => {
    it("uploads a public photo, served back from /media", async () => {
      const shop = await prisma.client.shop.findFirstOrThrow({ where: { slug: shopSlugs[0] } });
      const uploaded = await request(app.getHttpServer()).post(`/api/v1/merchant/shops/${shop.id}/images`).set(auth(applicant)).attach("file", PNG, "photo.png").expect(201);
      expect(uploaded.body.data.url).toMatch(/^\/media\/public\/shops\//);
      const served = await request(app.getHttpServer()).get(`/api/v1${uploaded.body.data.url.replace(/^\/media/, "/media")}`).expect(200);
      expect(served.headers["content-type"]).toBe("image/png");
      await request(app.getHttpServer()).post(`/api/v1/merchant/shops/${shop.id}/images`).set(auth(stranger)).attach("file", PNG, "photo.png").expect(404);

      // …then used for a new product, filed under one of the shop's aisles.
      const aisles = await request(app.getHttpServer()).get(`/api/v1/merchant/shops/${shop.id}/aisles`).set(auth(applicant)).expect(200);
      expect(aisles.body.data.aisles.map((aisle: { slug: string }) => aisle.slug)).not.toContain("bons-plans");
      const created = await request(app.getHttpServer())
        .post(`/api/v1/merchant/shops/${shop.id}/products`)
        .set(auth(applicant))
        .send({ name: "Gombos frais", categorySlug: aisles.body.data.aisles[0].slug, packagingLabel: "500 g", priceCents: 350, stockQuantity: 12, imageUrl: uploaded.body.data.url })
        .expect(201);
      expect(created.body.data.product).toMatchObject({ name: "Gombos frais", imageUrl: uploaded.body.data.url });
      expect(created.body.data.catalogProduct).toMatchObject({ name: "Gombos frais", imageUrl: uploaded.body.data.url });
      // The photo is now on the shared sheet: the shop's listing can't change it.
      const locked = await request(app.getHttpServer()).patch(`/api/v1/merchant/shops/${shop.id}/products/${created.body.data.product.id}`).set(auth(applicant)).send({ imageUrl: null }).expect(400);
      expect(locked.body.code).toBe("CATALOG_FIELDS_LOCKED");
    });

    it("invites a manager and a member, who accept with the invited account only", async () => {
      const shop = await prisma.client.shop.findFirstOrThrow({ where: { slug: shopSlugs[0] } });
      const base = `/api/v1/merchant/shops/${shop.id}/team`;

      const invited = await request(app.getHttpServer()).post(`${base}/invitations`).set(auth(applicant)).send({ email: emails.manager, role: "MANAGER" }).expect(201);
      expectContract(teamSchema, invited.body.data);
      expect(invited.body.data.invitations).toEqual([expect.objectContaining({ email: emails.manager, role: "MANAGER" })]);
      const managerToken = notices.filter((notice) => notice.kind === "invitation" && notice.to === emails.manager).at(-1)!.token!;

      const preview = await request(app.getHttpServer()).get(`/api/v1/invitations/${managerToken}`).expect(200);
      expectContract(invitationPreviewSchema, preview.body.data);
      expect(preview.body.data).toMatchObject({ shopName: "Épicerie Test Admin", role: "MANAGER", state: "pending" });

      // A forwarded link is useless to another account.
      const wrongAccount = await request(app.getHttpServer()).post(`/api/v1/invitations/${managerToken}/accept`).set(auth(stranger));
      expect(wrongAccount.status).toBe(403);
      expect(wrongAccount.body.code).toBe("INVITATION_EMAIL_MISMATCH");

      const manager = await registerAndLogin(app, sentEmails, { email: emails.manager, firstName: "Moussa" });
      await request(app.getHttpServer()).post(`/api/v1/invitations/${managerToken}/accept`).set(auth(manager)).expect(200);
      await request(app.getHttpServer()).post(`/api/v1/invitations/${managerToken}/accept`).set(auth(manager)).expect(409);
      const myShops = await request(app.getHttpServer()).get("/api/v1/me/shops").set(auth(manager)).expect(200);
      expect(myShops.body.data.shops).toEqual([expect.objectContaining({ slug: shopSlugs[0], role: "MANAGER" })]);

      // A manager can invite team members, not other managers.
      const notAllowed = await request(app.getHttpServer()).post(`${base}/invitations`).set(auth(manager)).send({ email: emails.member, role: "MANAGER" });
      expect(notAllowed.status).toBe(403);
      await request(app.getHttpServer()).post(`${base}/invitations`).set(auth(manager)).send({ email: emails.member, role: "MEMBER" }).expect(201);
      const memberToken = notices.filter((notice) => notice.kind === "invitation" && notice.to === emails.member).at(-1)!.token!;
      const member = await registerAndLogin(app, sentEmails, { email: emails.member });
      await request(app.getHttpServer()).post(`/api/v1/invitations/${memberToken}/accept`).set(auth(member)).expect(200);

      // Members see the team but can't manage it — nor teammates' e-mails.
      const memberView = await request(app.getHttpServer()).get(base).set(auth(member)).expect(200);
      expect(memberView.body.data.canManage).toBe(false);
      expect(memberView.body.data.members.find((teammate: { isMe: boolean }) => !teammate.isMe).email).toBe("");
      await request(app.getHttpServer()).post(`${base}/invitations`).set(auth(member)).send({ email: emails.stranger, role: "MEMBER" }).expect(403);

      // Removal: never the owner, never yourself; a manager can remove a member.
      const team = await request(app.getHttpServer()).get(base).set(auth(applicant)).expect(200);
      const ownerRow = team.body.data.members.find((row: { role: string }) => row.role === "OWNER");
      const memberRow = team.body.data.members.find((row: { role: string }) => row.role === "MEMBER");
      await request(app.getHttpServer()).delete(`${base}/members/${ownerRow.id}`).set(auth(manager)).expect(403);
      await request(app.getHttpServer()).delete(`${base}/members/${ownerRow.id}`).set(auth(applicant)).expect(409);
      const removed = await request(app.getHttpServer()).delete(`${base}/members/${memberRow.id}`).set(auth(manager)).expect(200);
      expect(removed.body.data.members.map((row: { role: string }) => row.role).sort()).toEqual(["MANAGER", "OWNER"]);
      await request(app.getHttpServer()).get(base).set(auth(member)).expect(404);
    });

    it("revokes a pending invitation", async () => {
      const shop = await prisma.client.shop.findFirstOrThrow({ where: { slug: shopSlugs[0] } });
      const base = `/api/v1/merchant/shops/${shop.id}/team`;
      const invited = await request(app.getHttpServer()).post(`${base}/invitations`).set(auth(applicant)).send({ email: emails.stranger, role: "MEMBER" }).expect(201);
      const token = notices.filter((notice) => notice.kind === "invitation" && notice.to === emails.stranger).at(-1)!.token!;
      await request(app.getHttpServer()).delete(`${base}/invitations/${invited.body.data.invitations[0].id}`).set(auth(applicant)).expect(200);
      const preview = await request(app.getHttpServer()).get(`/api/v1/invitations/${token}`).expect(200);
      expect(preview.body.data.state).toBe("revoked");
      await request(app.getHttpServer()).post(`/api/v1/invitations/${token}/accept`).set(auth(stranger)).expect(409);
    });
  });
});
