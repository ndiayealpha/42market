import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import {
  adminCatalogPageSchema,
  adminCatalogSheetsPageSchema,
  adminFinancesSchema,
  adminOrderDetailSchema,
  adminOrdersPageSchema,
  adminOverviewSchema,
  adminPlatformSchema,
  adminShopsPageSchema,
  adminTransactionsPageSchema,
  adminUserDetailSchema,
  adminUsersPageSchema,
  platformRulesShapeSchema,
} from "@42markets/contracts";
import { createId } from "@paralleldrive/cuid2";
import request from "supertest";
import { z } from "zod";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { orderIncidentOf } from "../src/admin/admin-platform.service.js";
import { PlatformRulesService } from "../src/platform/platform-rules.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { createTestShop, deleteTestShop, deleteTestUsers } from "./helpers/shop-fixture.js";

function expectContract(schema: z.ZodType, data: unknown): void {
  const result = schema.safeParse(data);
  if (!result.success) throw new Error(z.prettifyError(result.error));
}

/**
 * Platform supervision. Runs against the shared dev database: it only
 * creates (and removes) its own shop, users and orders, and looks them up
 * by search so existing data never makes it flaky.
 */
describe("Admin platform (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentEmails: SentEmail[] = [];
  const notices: Array<{ kind: string; to: string }> = [];
  const SLUG = "e2e-admin-platform-shop";
  const emails = { admin: "e2e-admin-platform@example.com", customer: "e2e-admin-platform-customer@example.com", owner: "e2e-admin-platform-owner@example.com" };
  let admin: { accessToken: string; userId: string };
  let customer: { accessToken: string; userId: string };
  let owner: { accessToken: string; userId: string };
  let shopId: string;
  const orderIds: string[] = [];

  const as = (user: { accessToken: string }) => ({ Authorization: `Bearer ${user.accessToken}` });
  const server = () => app.getHttpServer();

  async function createOrder(input: { status: "PREPARING" | "COMPLETED" | "CANCELLED"; cancelledBy?: "MERCHANT"; paymentStatus?: "CAPTURED" | "FAILED"; missingItem?: boolean }) {
    const id = createId();
    const reference = `E2E-ADM-${id.slice(0, 8).toUpperCase()}`;
    const now = new Date();
    await prisma.client.order.create({
      data: {
        id,
        reference,
        userId: customer.userId,
        shopId,
        storeName: `Shop ${SLUG}`,
        status: input.status,
        cancelledBy: input.cancelledBy ?? null,
        isExpress: false,
        pickupStartAt: now,
        pickupEndAt: new Date(now.getTime() + 3600_000),
        vatRatePercent: 5.5,
        paymentMethod: input.paymentStatus ? "ONLINE" : "ONSITE",
        paymentStatus: input.paymentStatus ?? "NONE",
        capturedAmountCents: input.paymentStatus === "CAPTURED" ? 1000 : null,
        platformFeeCents: input.paymentStatus === "CAPTURED" ? 10 : null,
        qrToken: createId(),
        pin: "123456",
        items: {
          create: [
            { id: createId(), name: "Mangue", packagingLabel: "la pièce", quantity: 2, unitPrice: 5, isAvailable: true },
            ...(input.missingItem ? [{ id: createId(), name: "Gombo", packagingLabel: "500 g", quantity: 1, unitPrice: 3.6, isAvailable: false }] : []),
          ],
        },
        events: {
          create: [
            { id: createId(), type: "PLACED", actor: "CUSTOMER" },
            ...(input.status === "COMPLETED" ? [{ id: createId(), type: "COMPLETED" as const, actor: "MERCHANT" as const }] : []),
          ],
        },
      },
    });
    orderIds.push(id);
    return { id, reference };
  }

  beforeAll(async () => {
    const mailerMock: Partial<MailerService> = {
      sendVerificationEmail: async (to, _firstName, token) => void sentEmails.push({ to, token, kind: "verify" }),
      sendShopSuspendedEmail: async (to) => void notices.push({ kind: "suspended", to }),
      sendShopReactivatedEmail: async (to) => void notices.push({ kind: "reactivated", to }),
    };
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(MailerService).useValue(mailerMock).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = moduleFixture.get(PrismaService);

    await deleteTestShop(prisma, SLUG);
    await deleteTestUsers(prisma, Object.values(emails));
    admin = await registerAndLogin(app, sentEmails, { email: emails.admin });
    await prisma.client.user.update({ where: { id: admin.userId }, data: { role: "ADMIN" } });
    customer = await registerAndLogin(app, sentEmails, { email: emails.customer, firstName: "Kenza" });
    owner = await registerAndLogin(app, sentEmails, { email: emails.owner });
    ({ shopId } = await createTestShop(prisma, { slug: SLUG, members: [{ userId: owner.userId, role: "OWNER" }], products: [{ slug: "mangue-adm", price: 2, stockQuantity: 0 }] }));
  });

  afterAll(async () => {
    await prisma.client.order.deleteMany({ where: { id: { in: orderIds } } });
    await deleteTestShop(prisma, SLUG);
    await deleteTestUsers(prisma, Object.values(emails));
    await app.close();
  });

  it("keeps every supervision endpoint for the platform team (404 for anyone else)", async () => {
    const paths = ["overview", "shops", "orders", "orders.csv", "users", "catalog", "catalog/sheets", "finances", "finances/transactions", "platform"];
    for (const path of paths) {
      await request(server()).get(`/api/v1/admin/${path}`).expect(401);
      await request(server()).get(`/api/v1/admin/${path}`).set(as(customer)).expect(404);
      await request(server()).get(`/api/v1/admin/${path}`).set(as(owner)).expect(404);
    }
    await request(server()).patch(`/api/v1/admin/users/${customer.userId}`).set(as(owner)).send({ isActive: false }).expect(404);
    await request(server()).patch(`/api/v1/admin/shops/${shopId}/status`).set(as(customer)).send({ status: "SUSPENDED" }).expect(404);
    await request(server()).put(`/api/v1/admin/shops/${shopId}/services`).set(as(owner)).send({ services: ["envoi-colis"] }).expect(404);
  });

  it("answers every read with its contract", async () => {
    const reads: Array<[string, z.ZodType]> = [
      ["overview", adminOverviewSchema],
      ["shops", adminShopsPageSchema],
      ["orders", adminOrdersPageSchema],
      ["users", adminUsersPageSchema],
      ["catalog", adminCatalogPageSchema],
      ["catalog/sheets", adminCatalogSheetsPageSchema],
      ["finances?period=90", adminFinancesSchema],
      ["finances/transactions", adminTransactionsPageSchema],
      ["platform", adminPlatformSchema],
    ];
    for (const [path, schema] of reads) {
      const response = await request(server()).get(`/api/v1/admin/${path}`).set(as(admin)).expect(200);
      expectContract(schema, response.body.data);
    }
  });

  it("classifies orders, filters incidents and shows the detail with its timeline", async () => {
    const refused = await createOrder({ status: "CANCELLED", cancelledBy: "MERCHANT" });
    const missing = await createOrder({ status: "COMPLETED", missingItem: true, paymentStatus: "CAPTURED" });
    const fine = await createOrder({ status: "PREPARING" });

    const incidents = await request(server()).get(`/api/v1/admin/orders?filter=incidents&q=${encodeURIComponent(emails.customer)}`).set(as(admin)).expect(200);
    const references = incidents.body.data.orders.map((order: { reference: string }) => order.reference);
    expect(references).toEqual(expect.arrayContaining([refused.reference, missing.reference]));
    expect(references).not.toContain(fine.reference);
    expect(incidents.body.data.counts.all).toBe(3);

    const detail = await request(server()).get(`/api/v1/admin/orders/${missing.id}`).set(as(admin)).expect(200);
    expectContract(adminOrderDetailSchema, detail.body.data);
    expect(detail.body.data).toMatchObject({ incident: "ITEMS_UNAVAILABLE", orderedAmount: 13.6, missingAmount: 3.6, capturedAmountCents: 1000, platformFeeCents: 10 });
    expect(detail.body.data.events.map((event: { type: string }) => event.type)).toEqual(["PLACED", "COMPLETED"]);

    const csv = await request(server()).get(`/api/v1/admin/orders.csv?q=${encodeURIComponent(emails.customer)}`).set(as(admin)).expect(200);
    expect(csv.headers["content-type"]).toContain("text/csv");
    expect(csv.text).toContain(refused.reference);
    await request(server()).get("/api/v1/admin/orders/nope").set(as(admin)).expect(404);
  });

  it("marks an incident as handled: it leaves the badge, the queue and the tab at once, and can be reopened", async () => {
    const failed = await createOrder({ status: "CANCELLED", paymentStatus: "FAILED" });
    const fine = await createOrder({ status: "PREPARING" });
    const badge = async () => (await request(server()).get("/api/v1/admin/summary").set(as(admin)).expect(200)).body.data.orderIncidents as number;
    const tab = async (filter: string) =>
      (await request(server()).get(`/api/v1/admin/orders?filter=${filter}&q=${encodeURIComponent(emails.customer)}`).set(as(admin)).expect(200)).body.data.orders.map(
        (order: { id: string }) => order.id,
      );
    const before = await badge();

    await request(server()).put(`/api/v1/admin/orders/${failed.id}/incident`).set(as(owner)).send({ resolved: true }).expect(404);
    const notIncident = await request(server()).put(`/api/v1/admin/orders/${fine.id}/incident`).set(as(admin)).send({ resolved: true }).expect(409);
    expect(notIncident.body.code).toBe("NOT_AN_INCIDENT");

    const resolved = await request(server()).put(`/api/v1/admin/orders/${failed.id}/incident`).set(as(admin)).send({ resolved: true }).expect(200);
    expectContract(adminOrderDetailSchema, resolved.body.data);
    expect(resolved.body.data).toMatchObject({ incident: "PAYMENT_FAILED", incidentResolvedBy: expect.any(String) });
    expect(resolved.body.data.incidentResolvedAtIso).not.toBeNull();
    expect(await badge()).toBe(before - 1);
    expect(await tab("incidents")).not.toContain(failed.id);
    expect(await tab("resolved")).toContain(failed.id);
    const overview = await request(server()).get("/api/v1/admin/overview").set(as(admin)).expect(200);
    expect(overview.body.data.interventions.queue.map((item: { id: string }) => item.id)).not.toContain(failed.id);

    const reopened = await request(server()).put(`/api/v1/admin/orders/${failed.id}/incident`).set(as(admin)).send({ resolved: false }).expect(200);
    expect(reopened.body.data).toMatchObject({ incidentResolvedAtIso: null, incidentResolvedBy: null });
    expect(await badge()).toBe(before);
    expect(await tab("incidents")).toContain(failed.id);
  });

  it("lists the shop with its owner and 30-day figures, suspends and puts it back online", async () => {
    const list = await request(server()).get(`/api/v1/admin/shops?q=${SLUG}`).set(as(admin)).expect(200);
    const row = list.body.data.shops.find((shop: { id: string }) => shop.id === shopId);
    expect(row).toMatchObject({ status: "ACTIVE", isListed: true, owner: { email: emails.owner } });

    const suspended = await request(server()).patch(`/api/v1/admin/shops/${shopId}/status`).set(as(admin)).send({ status: "SUSPENDED", reason: "Contrôle hygiène" }).expect(200);
    expect(suspended.body.data).toMatchObject({ status: "SUSPENDED", isListed: false });
    expect(notices).toContainEqual({ kind: "suspended", to: emails.owner });
    // Off the public listing.
    await request(server()).get(`/api/v1/shops/${SLUG}`).expect(404);
    await request(server()).patch(`/api/v1/admin/shops/${shopId}/status`).set(as(admin)).send({ status: "SUSPENDED" }).expect(409);

    const back = await request(server()).patch(`/api/v1/admin/shops/${shopId}/status`).set(as(admin)).send({ status: "ACTIVE" }).expect(200);
    expect(back.body.data).toMatchObject({ status: "ACTIVE", isListed: true });
    expect(notices).toContainEqual({ kind: "reactivated", to: emails.owner });
  });

  it("corrects a shop's services, shown at once on the public listing, then restores them", async () => {
    const before = await prisma.client.shop.findUniqueOrThrow({ where: { id: shopId }, select: { services: true } });
    try {
      const updated = await request(server()).put(`/api/v1/admin/shops/${shopId}/services`).set(as(admin)).send({ services: ["envoi-colis", "point-relais-colis"] }).expect(200);
      expect(updated.body.data.services).toEqual(["point-relais-colis", "envoi-colis"]);
      const listing = await request(server()).get("/api/v1/shops").expect(200);
      expect(listing.body.data.shops.find((shop: { slug: string }) => shop.slug === SLUG).services).toEqual(["point-relais-colis", "envoi-colis"]);
      await request(server()).put(`/api/v1/admin/shops/${shopId}/services`).set(as(admin)).send({ services: ["inconnu"] }).expect(400);
      await request(server()).put(`/api/v1/admin/shops/missing-shop/services`).set(as(admin)).send({ services: [] }).expect(404);
    } finally {
      await prisma.client.shop.update({ where: { id: shopId }, data: { services: before.services } });
    }
  });

  it("disables an account (sign-in and refresh refused), never an admin nor oneself", async () => {
    const users = await request(server()).get(`/api/v1/admin/users?q=${encodeURIComponent(emails.customer)}`).set(as(admin)).expect(200);
    expect(users.body.data.users).toEqual([expect.objectContaining({ id: customer.userId, isActive: true })]);
    expect(users.body.data.users[0].ordersCount).toBeGreaterThan(0);

    const disabled = await request(server()).patch(`/api/v1/admin/users/${customer.userId}`).set(as(admin)).send({ isActive: false }).expect(200);
    expectContract(adminUserDetailSchema, disabled.body.data);
    expect(disabled.body.data.isActive).toBe(false);
    const login = await request(server()).post("/api/v1/auth/login").send({ email: emails.customer, password: "Password123!" });
    expect(login.status).toBe(403);
    expect(await prisma.client.session.count({ where: { userId: customer.userId, revokedAt: null } })).toBe(0);

    const disabledList = await request(server()).get(`/api/v1/admin/users?filter=disabled&q=${encodeURIComponent(emails.customer)}`).set(as(admin)).expect(200);
    expect(disabledList.body.data.totalCount).toBe(1);

    await request(server()).patch(`/api/v1/admin/users/${customer.userId}`).set(as(admin)).send({ isActive: true }).expect(200);
    await request(server()).post("/api/v1/auth/login").send({ email: emails.customer, password: "Password123!" }).expect(200);

    const self = await request(server()).patch(`/api/v1/admin/users/${admin.userId}`).set(as(admin)).send({ isActive: false }).expect(409);
    expect(self.body.code).toBe("CANNOT_CHANGE_SELF");
  });

  it("grants then withdraws the admin role: admin area at once, sessions closed on withdrawal, never one's own", async () => {
    await request(server()).put(`/api/v1/admin/users/${customer.userId}/role`).set(as(owner)).send({ isAdmin: true }).expect(404);
    await request(server()).put(`/api/v1/admin/users/${customer.userId}/role`).set(as(admin)).send({ isAdmin: "yes" }).expect(400);

    const granted = await request(server()).put(`/api/v1/admin/users/${customer.userId}/role`).set(as(admin)).send({ isAdmin: true }).expect(200);
    expectContract(adminUserDetailSchema, granted.body.data);
    expect(granted.body.data.role).toBe("ADMIN");
    // AdminGuard re-reads the role: the same access token opens the admin area right away.
    await request(server()).get("/api/v1/admin/overview").set(as(customer)).expect(200);
    const team = await request(server()).get("/api/v1/admin/platform").set(as(admin)).expect(200);
    expect(team.body.data.admins).toContainEqual(expect.objectContaining({ id: customer.userId }));
    // An admin can't be disabled from the accounts screen.
    await request(server()).patch(`/api/v1/admin/users/${customer.userId}`).set(as(admin)).send({ isActive: false }).expect(409);

    const self = await request(server()).put(`/api/v1/admin/users/${admin.userId}/role`).set(as(admin)).send({ isAdmin: false }).expect(409);
    expect(self.body.code).toBe("CANNOT_CHANGE_SELF");

    const withdrawn = await request(server()).put(`/api/v1/admin/users/${customer.userId}/role`).set(as(admin)).send({ isAdmin: false }).expect(200);
    expect(withdrawn.body.data.role).toBe("CUSTOMER");
    await request(server()).get("/api/v1/admin/overview").set(as(customer)).expect(404);
    expect(await prisma.client.session.count({ where: { userId: customer.userId, revokedAt: null } })).toBe(0);

    // Joining needs an active account with a verified e-mail.
    await prisma.client.user.update({ where: { id: customer.userId }, data: { emailVerified: false } });
    const unverified = await request(server()).put(`/api/v1/admin/users/${customer.userId}/role`).set(as(admin)).send({ isAdmin: true }).expect(409);
    expect(unverified.body.code).toBe("EMAIL_NOT_VERIFIED");
    await prisma.client.user.update({ where: { id: customer.userId }, data: { emailVerified: true, isActive: false } });
    const disabled = await request(server()).put(`/api/v1/admin/users/${customer.userId}/role`).set(as(admin)).send({ isAdmin: true }).expect(409);
    expect(disabled.body.code).toBe("ACCOUNT_DISABLED");
    await prisma.client.user.update({ where: { id: customer.userId }, data: { isActive: true } });
  });

  it("flags out-of-stock listings in the catalogue", async () => {
    const page = await request(server()).get(`/api/v1/admin/catalog?filter=out-of-stock&q=${encodeURIComponent(`Shop ${SLUG}`)}`).set(as(admin)).expect(200);
    expect(page.body.data.listings).toEqual([expect.objectContaining({ slug: "mangue-adm", stockQuantity: 0, shop: expect.objectContaining({ id: shopId }) })]);
  });
  it("switches restricted access on and off: admin only, public read, never cached, restored", async () => {
    const before = (await request(server()).get("/api/v1/platform/access").expect(200)).body.data.restricted as boolean;
    try {
      await request(server()).put("/api/v1/admin/platform/access").set(as(customer)).send({ restricted: true }).expect(404);
      await request(server()).put("/api/v1/admin/platform/access").set(as(admin)).send({ restricted: "yes" }).expect(400);

      const on = await request(server()).put("/api/v1/admin/platform/access").set(as(admin)).send({ restricted: true }).expect(200);
      expectContract(adminPlatformSchema, on.body.data);
      expect(on.body.data.access).toMatchObject({ restricted: true, updatedBy: expect.any(String) });
      const publicRead = await request(server()).get("/api/v1/platform/access").expect(200);
      expect(publicRead.body.data).toEqual({ restricted: true });
      expect(publicRead.headers["cache-control"]).toBe("no-store");

      const off = await request(server()).put("/api/v1/admin/platform/access").set(as(admin)).send({ restricted: false }).expect(200);
      expect(off.body.data.access.restricted).toBe(false);
      expect((await request(server()).get("/api/v1/platform/access").expect(200)).body.data).toEqual({ restricted: false });
    } finally {
      await prisma.client.platformSettings.update({ where: { id: "platform" }, data: { restrictedAccess: before } });
    }
  });

  it("edits the order rules: admin only, validated, public right away, then restored", async () => {
    const original = await prisma.client.platformSettings.findUnique({ where: { id: "platform" } });
    const rules = { commissionPercent: 2.5, acceptanceMinutes: 20, acceptanceReminderMinutes: 7, pickupLeadMinutes: 30, slotDurationMinutes: 45, expressReadyMinutes: 20, maxDaysAhead: 10 };
    try {
      await request(server()).put("/api/v1/admin/platform/rules").send(rules).expect(401);
      await request(server()).put("/api/v1/admin/platform/rules").set(as(owner)).send(rules).expect(404);
      const invalid = await request(server()).put("/api/v1/admin/platform/rules").set(as(admin)).send({ ...rules, acceptanceReminderMinutes: 20 }).expect(400);
      expect(JSON.stringify(invalid.body)).toContain("acceptanceReminderMinutes");
      await request(server()).put("/api/v1/admin/platform/rules").set(as(admin)).send({ ...rules, commissionPercent: 25 }).expect(400);
      await request(server()).put("/api/v1/admin/platform/rules").set(as(admin)).send({ ...rules, maxDaysAhead: 2 }).expect(400);

      const saved = await request(server()).put("/api/v1/admin/platform/rules").set(as(admin)).send(rules).expect(200);
      const platform = adminPlatformSchema.parse(saved.body.data);
      expect(platform.rules).toEqual(rules);
      expect(platform.rulesUpdatedBy).toBeTruthy();
      expect(platform.rulesUpdatedAtIso).not.toBeNull();

      const publicRules = await request(server()).get("/api/v1/platform/rules").expect(200);
      expect(platformRulesShapeSchema.parse(publicRules.body.data)).toEqual(rules);
      const finances = await request(server()).get("/api/v1/admin/finances").set(as(admin)).expect(200);
      expect(finances.body.data.commission.percent).toBe(2.5);
    } finally {
      // Leave the shared database exactly as it was.
      if (original) await prisma.client.platformSettings.update({ where: { id: "platform" }, data: { ...original } });
      else await prisma.client.platformSettings.deleteMany({ where: { id: "platform" } });
      app.get(PlatformRulesService).clearCache();
    }
  });
});

describe("orderIncidentOf", () => {
  const base = { paymentStatus: "NONE" as const, status: "COMPLETED" as const, cancelledBy: null, items: [{ isAvailable: true }] };
  it.each([
    [{ ...base, paymentStatus: "FAILED" as const }, "PAYMENT_FAILED"],
    [{ ...base, status: "CANCELLED" as const, cancelledBy: "MERCHANT" as const }, "REFUSED"],
    [{ ...base, status: "CANCELLED" as const, cancelledBy: "SYSTEM" as const }, "EXPIRED"],
    [{ ...base, items: [{ isAvailable: false }] }, "ITEMS_UNAVAILABLE"],
    [{ ...base, status: "CANCELLED" as const, cancelledBy: "CUSTOMER" as const }, null],
    [base, null],
  ])("%o → %s", (order, expected) => {
    expect(orderIncidentOf(order)).toBe(expected);
  });
});
