import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { HOME_PROMO_TEMPLATE_DEFINITIONS, type HomePromoSettings } from "@42markets/contracts";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { promoVisibility } from "../src/home-promos/home-promos.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { createTestShop, deleteTestShop, deleteTestUsers } from "./helpers/shop-fixture.js";

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);

/**
 * The home page rail. Runs against the shared dev database: it only deletes
 * the promos it created, and puts the settings and the order of existing
 * promos back as they were.
 */
describe("Home promos (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentEmails: SentEmail[] = [];
  const emails = { admin: "e2e-promos-admin@example.com", customer: "e2e-promos-customer@example.com" };
  let admin: { accessToken: string };
  let customer: { accessToken: string };
  const created: string[] = [];
  let savedSettings: HomePromoSettings;
  let savedOrder: string[];
  const SHOP_SLUG = "e2e-promos-target-shop";

  const as = (user: { accessToken: string }) => ({ Authorization: `Bearer ${user.accessToken}` });
  const server = () => app.getHttpServer();
  const publicIds = async () => ((await request(server()).get("/api/v1/home-promos").expect(200)).body.data.promos as Array<{ id: string }>).map((promo) => promo.id);
  const createPromo = async (template = "CUSTOM") => {
    const response = await request(server()).post("/api/v1/admin/home-promos").set(as(admin)).send({ template }).expect(201);
    created.push(response.body.data.id);
    if (template !== "CUSTOM") return response.body.data;
    // The custom template's placeholder title ("Votre titre") can't be published: give it a real one.
    const content = { ...response.body.data.content, title: "Fête des mangues" };
    return (await request(server()).patch(`/api/v1/admin/home-promos/${response.body.data.id}`).set(as(admin)).send({ content }).expect(200)).body.data;
  };
  const publish = (id: string, extra: Record<string, unknown> = {}) =>
    request(server()).patch(`/api/v1/admin/home-promos/${id}`).set(as(admin)).send({ status: "PUBLISHED", ...extra });

  beforeAll(async () => {
    const mailerMock: Partial<MailerService> = {
      sendVerificationEmail: async (to, _firstName, token) => {
        sentEmails.push({ to, token, kind: "verify" });
      },
    };
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(MailerService).useValue(mailerMock).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = moduleFixture.get(PrismaService);

    await deleteTestUsers(prisma, Object.values(emails));
    await deleteTestShop(prisma, SHOP_SLUG);
    const adminUser = await registerAndLogin(app, sentEmails, { email: emails.admin });
    await prisma.client.user.update({ where: { id: adminUser.userId }, data: { role: "ADMIN" } });
    admin = adminUser;
    customer = await registerAndLogin(app, sentEmails, { email: emails.customer });

    const view = await request(server()).get("/api/v1/admin/home-promos").set(as(admin)).expect(200);
    savedSettings = view.body.data.settings;
    savedOrder = view.body.data.promos.map((promo: { id: string }) => promo.id);
  });

  afterAll(async () => {
    await prisma.client.homePromo.deleteMany({ where: { id: { in: created } } });
    await deleteTestShop(prisma, SHOP_SLUG);
    await request(server()).put("/api/v1/admin/home-promos/settings").set(as(admin)).send(savedSettings);
    await prisma.client.$transaction(savedOrder.map((id, position) => prisma.client.homePromo.updateMany({ where: { id }, data: { position } })));
    await deleteTestUsers(prisma, Object.values(emails));
    await app.close();
  });

  it("keeps the whole admin API for the platform team (404 for anyone else)", async () => {
    await request(server()).get("/api/v1/admin/home-promos").expect(401);
    await request(server()).get("/api/v1/admin/home-promos").set(as(customer)).expect(404);
    await request(server()).post("/api/v1/admin/home-promos").set(as(customer)).send({ template: "CUSTOM" }).expect(404);
    await request(server()).put("/api/v1/admin/home-promos/settings").set(as(customer)).send(savedSettings).expect(404);
    await request(server()).post("/api/v1/admin/home-promos/images").set(as(customer)).attach("file", PNG, "a.png").expect(404);
  });

  it("creates a draft from the template's defaults, invisible until published", async () => {
    const promo = await createPromo("ANTI_GASPI");
    expect(promo).toMatchObject({ template: "ANTI_GASPI", status: "DRAFT", isActive: true, visibility: "DRAFT", kind: "LINK", scope: "NATIONAL", zones: [], targetInfo: null });
    expect(promo.content).toEqual(HOME_PROMO_TEMPLATE_DEFINITIONS.ANTI_GASPI.defaults);
    expect(await publicIds()).not.toContain(promo.id);

    const published = await publish(promo.id).expect(200);
    expect(published.body.data.visibility).toBe("LIVE");
    expect(await publicIds()).toContain(promo.id);
  });

  it("only shows active promos within their publication period", async () => {
    const inactive = await createPromo();
    await publish(inactive.id, { isActive: false }).expect(200);
    const scheduled = await createPromo();
    const later = await publish(scheduled.id, { startsAtIso: new Date(Date.now() + 86_400_000).toISOString() }).expect(200);
    expect(later.body.data.visibility).toBe("SCHEDULED");
    const expired = await createPromo();
    const past = await publish(expired.id, { startsAtIso: new Date(Date.now() - 2 * 86_400_000).toISOString(), endsAtIso: new Date(Date.now() - 86_400_000).toISOString() }).expect(200);
    expect(past.body.data.visibility).toBe("EXPIRED");

    const visible = await publicIds();
    for (const id of [inactive.id, scheduled.id, expired.id]) expect(visible).not.toContain(id);
  });

  it("rejects an end before the start, even against the stored start", async () => {
    const promo = await createPromo();
    await publish(promo.id, { startsAtIso: "2030-01-02T10:00:00.000Z", endsAtIso: "2030-01-01T10:00:00.000Z" }).expect(400);
    await publish(promo.id, { startsAtIso: "2030-01-02T10:00:00.000Z" }).expect(200);
    const response = await publish(promo.id, { endsAtIso: "2030-01-01T10:00:00.000Z" }).expect(400);
    expect(response.body.code).toBe("INVALID_PERIOD");
  });

  it("validates content and keeps it to what the template exposes", async () => {
    const promo = await createPromo("CUSTOM");
    const content = { ...HOME_PROMO_TEMPLATE_DEFINITIONS.CUSTOM.defaults, title: "Fête du mafé", liveFigures: true, href: "/main/recettes" };
    const saved = await request(server()).patch(`/api/v1/admin/home-promos/${promo.id}`).set(as(admin)).send({ content }).expect(200);
    expect(saved.body.data.content).toMatchObject({ title: "Fête du mafé", href: "/main/recettes", liveFigures: false });

    for (const bad of [{ href: "javascript:alert(1)" }, { href: "//evil.example" }, { imageUrl: "https://evil.example/x.png" }, { title: "" }, { colors: { bgFrom: "red" } }]) {
      await request(server()).patch(`/api/v1/admin/home-promos/${promo.id}`).set(as(admin)).send({ content: { ...content, ...bad } }).expect(400);
    }
  });

  it("stores a Figma banner model with its shape lines, and reads old content without one", async () => {
    const promo = await createPromo("ANTI_GASPI");
    const content = { ...HOME_PROMO_TEMPLATE_DEFINITIONS.ANTI_GASPI.defaults, design: "forme-sceau", shapeTop: "SAUVEZ", shapeValue: "-60%", shapeBottom: "Dès 17h30" };
    const saved = await request(server()).patch(`/api/v1/admin/home-promos/${promo.id}`).set(as(admin)).send({ content }).expect(200);
    expect(saved.body.data.content).toMatchObject({ design: "forme-sceau", shapeTop: "SAUVEZ", shapeValue: "-60%", shapeBottom: "Dès 17h30" });

    for (const bad of [{ design: "forme-inconnue" }, { shapeValue: "1234567890123" }]) {
      await request(server()).patch(`/api/v1/admin/home-promos/${promo.id}`).set(as(admin)).send({ content: { ...content, ...bad } }).expect(400);
    }

    // Content saved before the models existed: no design, the classic tile.
    const legacy: Record<string, unknown> = { ...content };
    for (const key of ["design", "shapeTop", "shapeValue", "shapeBottom"]) delete legacy[key];
    await prisma.client.homePromo.update({ where: { id: promo.id }, data: { content: legacy as object } });
    const listed = await request(server()).get("/api/v1/admin/home-promos").set(as(admin)).expect(200);
    expect(listed.body.data.promos.find((row: { id: string }) => row.id === promo.id).content).toMatchObject({ design: null, shapeTop: null, shapeValue: null, shapeBottom: null });
  });

  it("duplicates as a draft right after the original", async () => {
    const promo = await createPromo("NEW_ARRIVALS");
    await publish(promo.id).expect(200);
    const copy = await request(server()).post(`/api/v1/admin/home-promos/${promo.id}/duplicate`).set(as(admin)).expect(201);
    created.push(copy.body.data.id);
    expect(copy.body.data).toMatchObject({ template: "NEW_ARRIVALS", status: "DRAFT", position: promo.position + 1 });
    expect(copy.body.data.content).toEqual(promo.content);
  });

  it("reorders with the full list only", async () => {
    const view = await request(server()).get("/api/v1/admin/home-promos").set(as(admin)).expect(200);
    const ids: string[] = view.body.data.promos.map((promo: { id: string }) => promo.id);
    const reversed = [...ids].reverse();
    const response = await request(server()).put("/api/v1/admin/home-promos/order").set(as(admin)).send({ ids: reversed }).expect(200);
    expect(response.body.data.promos.map((promo: { id: string }) => promo.id)).toEqual(reversed);

    const stale = await request(server()).put("/api/v1/admin/home-promos/order").set(as(admin)).send({ ids: reversed.slice(1) }).expect(409);
    expect(stale.body.code).toBe("ORDER_OUTDATED");
    await request(server()).put("/api/v1/admin/home-promos/order").set(as(admin)).send({ ids: [...reversed.slice(1), reversed[1]] }).expect(409);
  });

  it("deletes a promo", async () => {
    const promo = await createPromo();
    await request(server()).delete(`/api/v1/admin/home-promos/${promo.id}`).set(as(admin)).expect(200);
    await request(server()).delete(`/api/v1/admin/home-promos/${promo.id}`).set(as(admin)).expect(404);
  });

  it("switching the section off empties the public rail", async () => {
    const promo = await createPromo();
    await publish(promo.id).expect(200);
    await request(server()).put("/api/v1/admin/home-promos/settings").set(as(admin)).send({ ...savedSettings, enabled: false, speedPxPerSecond: 60 }).expect(200);
    const off = await request(server()).get("/api/v1/home-promos").expect(200);
    expect(off.body.data.settings).toMatchObject({ enabled: false, speedPxPerSecond: 60 });
    expect(off.body.data.promos).toEqual([]);

    await request(server()).put("/api/v1/admin/home-promos/settings").set(as(admin)).send({ ...savedSettings, speedPxPerSecond: 500 }).expect(400);
    await request(server()).put("/api/v1/admin/home-promos/settings").set(as(admin)).send({ ...savedSettings, enabled: true }).expect(200);
  });

  it("links a block to a shop or a product, delivers it by zone, and hides it while the target can't be shown", async () => {
    const shop = await createTestShop(prisma, { slug: SHOP_SLUG, products: [{ slug: "mangue-e2e", price: 2, compareAtPrice: 3, stockQuantity: 3 }] });
    const [product] = shop.products;
    const zone = await prisma.client.zone.findUniqueOrThrow({ where: { slug: "saint-etienne" } });
    await prisma.client.shop.update({ where: { id: shop.shopId }, data: { zoneId: zone.id } });

    // The pickers: admin only, visible shops / one shop's active products.
    await request(server()).get("/api/v1/admin/home-promos/targets/shops").set(as(customer)).expect(404);
    const shops = await request(server()).get(`/api/v1/admin/home-promos/targets/shops?q=${SHOP_SLUG}`).set(as(admin)).expect(200);
    expect(shops.body.data.shops).toEqual([expect.objectContaining({ id: shop.shopId, slug: SHOP_SLUG, zone: expect.objectContaining({ id: zone.id }) })]);
    await request(server()).get("/api/v1/admin/home-promos/targets/products?q=mangue").set(as(admin)).expect(400);
    const products = await request(server()).get(`/api/v1/admin/home-promos/targets/products?shopId=${shop.shopId}&q=mangue`).set(as(admin)).expect(200);
    expect(products.body.data.products).toEqual([
      expect.objectContaining({ id: product.id, shopId: shop.shopId, shopName: `Shop ${SHOP_SLUG}`, unavailableReason: null, promotion: expect.objectContaining({ price: 2, compareAtPrice: 3, discountPercent: 33 }) }),
    ]);

    const promo = await createPromo();
    const content = { ...promo.content, href: "/main/home" };
    const targeting = (target: object, delivery: object = { scope: "LOCAL" }) => ({ content, targeting: { target, delivery } });
    const saved = (body: object) => request(server()).patch(`/api/v1/admin/home-promos/${promo.id}`).set(as(admin)).send(body);
    const unknown = await saved(targeting({ kind: "PRODUCT", productId: "nope" })).expect(400);
    expect(unknown.body.code).toBe("TARGET_NOT_FOUND");
    await saved(targeting({ kind: "LINK" })).expect(400); // a free link has no shop to follow: LOCAL refused

    // The stored link is derived from the target, whatever was typed; the product's own prices are untouched.
    const linked = await publish(promo.id, targeting({ kind: "PRODUCT", productId: product.id })).expect(200);
    const productHref = `/main/epiceries/${SHOP_SLUG}/produits/mangue-e2e`;
    expect(linked.body.data).toMatchObject({ kind: "PRODUCT", scope: "LOCAL", visibility: "LIVE", content: { href: productHref } });
    expect(linked.body.data.targetInfo).toMatchObject({ href: productHref, available: true, unavailableReason: null, shop: { id: shop.shopId }, product: { id: product.id, price: 2, compareAtPrice: 3 } });

    const SAINT_ETIENNE = "lat=45.44&lng=4.39";
    const publicPromo = async (position = SAINT_ETIENNE) => {
      const response = await request(server()).get(`/api/v1/home-promos${position ? `?${position}` : ""}`).expect(200);
      return (response.body.data.promos as Array<{ id: string; content: { href: string } }>).find((entry) => entry.id === promo.id);
    };
    expect(await publicPromo()).toMatchObject({ kind: "PRODUCT", content: { href: productHref }, product: { name: "Produit mangue-e2e", price: 2, compareAtPrice: 3, discountPercent: 33, shopSlug: SHOP_SLUG } });
    // Local: not for visitors elsewhere, nor without a position.
    expect(await publicPromo("lat=48.85&lng=2.35")).toBeUndefined();
    expect(await publicPromo("")).toBeUndefined();
    await request(server()).get("/api/v1/home-promos?lat=45.44").expect(400);
    await request(server()).get("/api/v1/home-promos?lat=10&lng=4.39").expect(400);

    // The public link follows a renamed slug.
    await prisma.client.product.update({ where: { id: product.id }, data: { slug: "mangue-e2e-2" } });
    expect((await publicPromo())?.content.href).toBe(`/main/epiceries/${SHOP_SLUG}/produits/mangue-e2e-2`);

    // Hidden — and flagged with the reason in the admin — when the promotion ends, the stock runs out, or the product is withdrawn.
    const flagged = async () => {
      const adminView = await request(server()).get("/api/v1/admin/home-promos").set(as(admin)).expect(200);
      return adminView.body.data.promos.find((entry: { id: string }) => entry.id === promo.id);
    };
    for (const [change, reason] of [
      [{ promoEndsAt: new Date(Date.now() - 1000) }, "PROMO_ENDED"],
      [{ promoEndsAt: null, stockQuantity: 0 }, "OUT_OF_STOCK"],
      [{ stockQuantity: 3, isActive: false }, "PRODUCT_INACTIVE"],
    ] as const) {
      await prisma.client.product.update({ where: { id: product.id }, data: change });
      expect(await publicPromo()).toBeUndefined();
      expect(await flagged()).toMatchObject({ visibility: "UNAVAILABLE", targetInfo: { available: false, unavailableReason: reason } });
    }
    await prisma.client.product.update({ where: { id: product.id }, data: { isActive: true } });
    expect(await publicPromo()).toBeDefined();

    // A shop block, shown to the zones picked rather than the shop's own; hidden while the shop is suspended.
    const shopLinked = await publish(promo.id, targeting({ kind: "SHOP", shopId: shop.shopId }, { scope: "ZONES", zoneIds: [zone.id] })).expect(200);
    expect(shopLinked.body.data).toMatchObject({ kind: "SHOP", scope: "ZONES", content: { href: `/main/epiceries/${SHOP_SLUG}` }, zones: [{ id: zone.id }] });
    expect(await publicPromo()).toMatchObject({ kind: "SHOP", shop: { slug: SHOP_SLUG } });
    expect(await publicPromo("lat=48.85&lng=2.35")).toBeUndefined();
    await prisma.client.shop.update({ where: { id: shop.shopId }, data: { status: "SUSPENDED" } });
    expect(await publicPromo()).toBeUndefined();
    expect(await flagged()).toMatchObject({ visibility: "UNAVAILABLE", targetInfo: { unavailableReason: "SHOP_NOT_LISTED" } });

    // Back to a free link shown to everyone.
    const free = await publish(promo.id, targeting({ kind: "LINK" }, { scope: "NATIONAL" })).expect(200);
    expect(free.body.data).toMatchObject({ visibility: "LIVE", kind: "LINK", scope: "NATIONAL", zones: [], targetInfo: null, content: { href: "/main/home" } });
    expect(await publicPromo("")).toMatchObject({ kind: "LINK" });

    // A block can't be deleted from under its target: the shop's tests clean up the block first.
    await publish(promo.id, targeting({ kind: "SHOP", shopId: shop.shopId })).expect(200);
    await expect(prisma.client.shop.delete({ where: { id: shop.shopId } })).rejects.toThrow();
  });

  it("stores an uploaded image publicly and refuses non-images", async () => {
    const upload = await request(server()).post("/api/v1/admin/home-promos/images").set(as(admin)).attach("file", PNG, "banniere.png").expect(201);
    expect(upload.body.data.url).toMatch(/^\/media\/public\/promos\/[a-z0-9]+\.png$/);
    await request(server()).post("/api/v1/admin/home-promos/images").set(as(admin)).attach("file", Buffer.from("not an image"), { filename: "x.png", contentType: "image/png" }).expect(400);
  });
});

describe("promoVisibility", () => {
  const now = new Date("2030-06-01T12:00:00Z");
  const base = { status: "PUBLISHED" as const, isActive: true, startsAt: null, endsAt: null };
  it.each([
    [{ ...base, status: "DRAFT" as const }, "DRAFT"],
    [{ ...base, isActive: false }, "INACTIVE"],
    [{ ...base, startsAt: new Date("2030-06-02T00:00:00Z") }, "SCHEDULED"],
    [{ ...base, endsAt: now }, "EXPIRED"],
    [{ ...base, startsAt: now, endsAt: new Date("2030-06-02T00:00:00Z") }, "LIVE"],
  ])("%o → %s", (promo, expected) => {
    expect(promoVisibility(promo, now)).toBe(expected);
  });

  it("is UNAVAILABLE when it would be live but its target isn't visible", () => {
    expect(promoVisibility(base, now, false)).toBe("UNAVAILABLE");
    expect(promoVisibility({ ...base, status: "DRAFT" }, now, false)).toBe("DRAFT");
  });
});
