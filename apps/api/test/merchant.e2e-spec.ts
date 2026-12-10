import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { createTestShop, deleteTestShop, deleteTestUsers, type FixtureProduct, validPickupSlot } from "./helpers/shop-fixture.js";

const SHOP = "e2e-merchant-shop";
const OTHER_SHOP = "e2e-merchant-other";

describe("Merchant back-office (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentEmails: SentEmail[] = [];
  const emails = {
    owner: "e2e-merchant-owner@example.com",
    member: "e2e-merchant-member@example.com",
    customer: "e2e-merchant-customer@example.com",
    stranger: "e2e-merchant-stranger@example.com",
  };
  let owner: { userId: string; accessToken: string };
  let member: { userId: string; accessToken: string };
  let customer: { userId: string; accessToken: string };
  let stranger: { userId: string; accessToken: string };
  let shopId: string;
  let otherShopId: string;
  let products: FixtureProduct[];
  let otherProduct: FixtureProduct;

  const auth = (user: { accessToken: string }) => ({ Authorization: `Bearer ${user.accessToken}` });

  async function placeOrder(lines: Array<{ product: FixtureProduct; quantity: number }>): Promise<string> {
    const response = await request(app.getHttpServer())
      .post("/api/v1/orders")
      .set(auth(customer))
      .send({
        storeSlug: SHOP,
        storeName: "x",
        lines: lines.map(({ product, quantity }) => ({ id: product.id, productId: product.id, name: "x", packagingLabel: "x", quantity, unitPrice: 1, image: { alt: "x" } })),
        slot: validPickupSlot(),
        paymentMethod: "onsite",
      })
      .expect(201);
    return response.body.data.id;
  }

  beforeAll(async () => {
    const mailerMock: Partial<MailerService> = {
      sendVerificationEmail: async (to, _firstName, token) => {
        sentEmails.push({ to, token, kind: "verify" });
      },
      sendPasswordResetEmail: async () => {},
    };
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(MailerService).useValue(mailerMock).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = moduleFixture.get(PrismaService);

    await deleteTestShop(prisma, SHOP);
    await deleteTestShop(prisma, OTHER_SHOP);
    await deleteTestUsers(prisma, Object.values(emails));
    owner = await registerAndLogin(app, sentEmails, { email: emails.owner, firstName: "Awa" });
    member = await registerAndLogin(app, sentEmails, { email: emails.member, firstName: "Moussa" });
    customer = await registerAndLogin(app, sentEmails, { email: emails.customer, firstName: "Jane", lastName: "Doe" });
    stranger = await registerAndLogin(app, sentEmails, { email: emails.stranger });

    const shop = await createTestShop(prisma, {
      slug: SHOP,
      members: [
        { userId: owner.userId, role: "OWNER" },
        { userId: member.userId, role: "MEMBER" },
      ],
      products: [
        { slug: "mangue", price: 2, stockQuantity: 10 },
        { slug: "papaye", price: 3, stockQuantity: 4, lowStockThreshold: 5 },
        { slug: "goyave", price: 1.5, compareAtPrice: 2, stockQuantity: 0 },
      ],
    });
    shopId = shop.shopId;
    products = shop.products;
    const other = await createTestShop(prisma, { slug: OTHER_SHOP, members: [{ userId: stranger.userId, role: "OWNER" }], products: [{ slug: "secret", price: 9, stockQuantity: 9 }] });
    otherShopId = other.shopId;
    otherProduct = other.products[0];
  });

  afterAll(async () => {
    await deleteTestShop(prisma, SHOP);
    await deleteTestShop(prisma, OTHER_SHOP);
    await deleteTestUsers(prisma, Object.values(emails));
    await app.close();
  });

  describe("profiles & access", () => {
    it("lists only the user's own shops, with their role", async () => {
      const mine = await request(app.getHttpServer()).get("/api/v1/me/shops").set(auth(member)).expect(200);
      expect(mine.body.data.shops).toEqual([expect.objectContaining({ id: shopId, role: "MEMBER", status: "ACTIVE" })]);

      const none = await request(app.getHttpServer()).get("/api/v1/me/shops").set(auth(customer)).expect(200);
      expect(none.body.data.shops).toEqual([]);
    });

    it("requires authentication", async () => {
      await request(app.getHttpServer()).get(`/api/v1/merchant/shops/${shopId}/profile`).expect(401);
    });

    it("hides another shop's back-office behind a 404 (changing the id in the URL gives nothing)", async () => {
      const response = await request(app.getHttpServer()).get(`/api/v1/merchant/shops/${otherShopId}/products`).set(auth(owner));
      expect(response.status).toBe(404);
      expect(response.body.code).toBe("SHOP_NOT_FOUND");
      await request(app.getHttpServer()).get(`/api/v1/merchant/shops/${shopId}/orders`).set(auth(customer)).expect(404);
    });

    it("can't reach another shop's product through its own shop id", async () => {
      await request(app.getHttpServer()).get(`/api/v1/merchant/shops/${shopId}/products/${otherProduct.id}`).set(auth(owner)).expect(404);
      await request(app.getHttpServer()).patch(`/api/v1/merchant/shops/${shopId}/products/${otherProduct.id}`).set(auth(owner)).send({ price: 0 }).expect(404);
      const untouched = await prisma.client.product.findUniqueOrThrow({ where: { id: otherProduct.id } });
      expect(untouched.price).toBe(9);
    });

    it("lets a MEMBER read but not edit the profile or the stock", async () => {
      const profile = await request(app.getHttpServer()).get(`/api/v1/merchant/shops/${shopId}/profile`).set(auth(member)).expect(200);
      expect(profile.body.data).toMatchObject({ ownerFirstName: "Moussa", role: "MEMBER" });

      const denied = await request(app.getHttpServer()).patch(`/api/v1/merchant/shops/${shopId}/profile`).set(auth(member)).send({ slogan: "Nope" });
      expect(denied.status).toBe(403);
      expect(denied.body.code).toBe("SHOP_PERMISSION_DENIED");
      await request(app.getHttpServer()).patch(`/api/v1/merchant/shops/${shopId}/products/${products[0].id}`).set(auth(member)).send({ price: 1 }).expect(403);
    });
  });

  describe("profile", () => {
    it("updates the shop profile, applying one daily window to the open days", async () => {
      const response = await request(app.getHttpServer())
        .patch(`/api/v1/merchant/shops/${shopId}/profile`)
        .set(auth(owner))
        .send({ storeName: "Le Comptoir Test", slogan: "Frais du jour", openingHours: { opensAt: "09:00", closesAt: "19:00" }, address: { city: "Saint-Étienne", postalCode: "42000" } })
        .expect(200);
      expect(response.body.data).toMatchObject({ storeName: "Le Comptoir Test", slogan: "Frais du jour", openingHours: { opensAt: "09:00", closesAt: "19:00" } });
      const shop = await prisma.client.shop.findUniqueOrThrow({ where: { id: shopId } });
      // The test shop opens every day (TEST_OPENING_HOURS): the new window applies to those same days, none added or dropped.
      expect(shop.openingHours).toEqual(Object.fromEntries(["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((day) => [day, { open: "09:00", close: "19:00" }])));
    });

    it("rejects closing before opening", async () => {
      await request(app.getHttpServer()).patch(`/api/v1/merchant/shops/${shopId}/profile`).set(auth(owner)).send({ openingHours: { opensAt: "19:00", closesAt: "09:00" } }).expect(400);
    });
  });

  describe("stock", () => {
    it("lists the shop's products with computed states", async () => {
      const list = (query: string) => request(app.getHttpServer()).get(`/api/v1/merchant/shops/${shopId}/products?${query}`).set(auth(owner)).expect(200);
      const active = await list("filtre=actifs");
      const rupture = await list("filtre=rupture");
      const bySlug = Object.fromEntries([...active.body.data.items, ...rupture.body.data.items].map((item: { slug: string }) => [item.slug, item]));
      expect(bySlug.mangue).toMatchObject({ status: "active", isPromo: false });
      expect(bySlug.papaye).toMatchObject({ status: "low-stock" });
      expect(bySlug.goyave).toMatchObject({ status: "out-of-stock", isPromo: true });
    });

    it("filters each chip in the database exactly like the items' own computed states, and pages", async () => {
      const list = (query: string) => request(app.getHttpServer()).get(`/api/v1/merchant/shops/${shopId}/products?${query}`).set(auth(owner)).expect(200);
      const predicates: Record<string, (item: { isActive: boolean; status: string; isPromo: boolean; isShortDated: boolean; isNew: boolean }) => boolean> = {
        actifs: (item) => item.isActive,
        "stock-bas": (item) => item.status === "low-stock",
        rupture: (item) => item.status === "out-of-stock",
        promo: (item) => item.isPromo,
        "date-courte": (item) => item.isShortDated,
        nouveautes: (item) => item.isNew,
      };
      // Every product of the shop, whatever its state (the chips overlap, together they cover it).
      const everything = new Map<string, Parameters<(typeof predicates)["actifs"]>[0] & { id: string }>();
      for (const chip of ["actifs", "rupture"]) {
        for (const item of (await list(`filtre=${chip}&limit=50`)).body.data.items) everything.set(item.id, item);
      }
      for (const [chip, predicate] of Object.entries(predicates)) {
        const page = await list(`filtre=${chip}&limit=50`);
        const expected = [...everything.values()].filter(predicate).map((item) => item.id).sort();
        expect([chip, page.body.data.items.map((item: { id: string }) => item.id).sort()]).toEqual([chip, expected]);
        expect(page.body.data.counts[chip]).toBe(expected.length);
      }

      const first = await list("filtre=actifs&limit=1");
      expect(first.body.data.items).toHaveLength(1);
      expect(first.body.data.nextCursor).toBe(first.body.data.totalCount > 1 ? 1 : null);
      const search = await list("filtre=actifs&q=MANGUE");
      expect(search.body.data.items.map((item: { slug: string }) => item.slug)).toEqual(["mangue"]);
    });

    it("summarizes the catalog, filters by aisle and badge, and sorts", async () => {
      const list = (query: string) => request(app.getHttpServer()).get(`/api/v1/merchant/shops/${shopId}/products?${query}`).set(auth(owner)).expect(200);
      const slugs = (response: request.Response) => response.body.data.items.map((item: { slug: string }) => item.slug);

      const first = await list("filtre=actifs");
      // mangue 2 € × 10 + papaye 3 € × 4 + goyave sold out; papaye (4 ≤ 5) and goyave (0) need restocking.
      expect(first.body.data.summary).toEqual({ productCount: 3, activeProductCount: 3, activeAisleCount: 1, stockValue: 32, restockCount: 2 });

      expect(slugs(await list("filtre=actifs&tri=urgence"))).toEqual(["goyave", "papaye", "mangue"]);
      expect(slugs(await list("filtre=actifs&tri=prix-desc"))).toEqual(["papaye", "mangue", "goyave"]);
      expect(slugs(await list("filtre=actifs&rayon=fruits")).sort()).toEqual(["goyave", "mangue", "papaye"]);
      expect((await list("filtre=actifs&rayon=inconnu")).body.data.totalCount).toBe(0);

      const tagged = await request(app.getHttpServer()).patch(`/api/v1/merchant/shops/${shopId}/products/${products[0].id}`).set(auth(owner)).send({ tag: "arrivage" }).expect(200);
      expect(tagged.body.data.tag).toBe("arrivage");
      expect(slugs(await list("filtre=actifs&tag=arrivage"))).toEqual(["mangue"]);
      await request(app.getHttpServer()).patch(`/api/v1/merchant/shops/${shopId}/products/${products[0].id}`).set(auth(owner)).send({ tag: null }).expect(200);
      expect((await list("filtre=actifs&tag=arrivage")).body.data.totalCount).toBe(0);

      const aisles = await request(app.getHttpServer()).get(`/api/v1/merchant/shops/${shopId}/aisles`).set(auth(member)).expect(200);
      expect(aisles.body.data.aisles).toEqual([{ slug: "fruits", label: "Fruits", productCount: 3 }]);
      await request(app.getHttpServer()).patch(`/api/v1/merchant/shops/${shopId}/products/${products[0].id}`).set(auth(member)).send({ tag: "frais" }).expect(403);
    });

    it("updates price, promo and stock; refuses an incoherent crossed-out price", async () => {
      const updated = await request(app.getHttpServer())
        .patch(`/api/v1/merchant/shops/${shopId}/products/${products[0].id}`)
        .set(auth(owner))
        .send({ price: 1.5, compareAtPrice: 2, stockQuantity: 12 })
        .expect(200);
      expect(updated.body.data).toMatchObject({ price: 1.5, compareAtPrice: 2, isPromo: true, stockQuantity: 12 });

      const invalid = await request(app.getHttpServer()).patch(`/api/v1/merchant/shops/${shopId}/products/${products[0].id}`).set(auth(owner)).send({ compareAtPrice: 1 });
      expect(invalid.status).toBe(400);
      expect(invalid.body.code).toBe("INVALID_PROMO_PRICE");
    });

    it("creates then deletes a product", async () => {
      const created = await request(app.getHttpServer())
        .post(`/api/v1/merchant/shops/${shopId}/products`)
        .set(auth(owner))
        .send({ name: "Mangue Kent", categorySlug: "fruits", packagingLabel: "la pièce", priceCents: 220, stockQuantity: 6, sku: "3760123456789" })
        .expect(201);
      expect(created.body.data.product).toMatchObject({ slug: "mangue-kent", aisleSlug: "fruits", sku: "3760123456789", price: 2.2, priceCents: 220 });
      const bySku = await request(app.getHttpServer()).get(`/api/v1/merchant/shops/${shopId}/products?filtre=actifs&q=376012`).set(auth(owner)).expect(200);
      expect(bySku.body.data.items.map((item: { slug: string }) => item.slug)).toEqual(["mangue-kent"]);
      await request(app.getHttpServer()).delete(`/api/v1/merchant/shops/${shopId}/products/${created.body.data.product.id}`).set(auth(owner)).expect(200);
    });
  });

  describe("orders", () => {
    it("runs an order through preparation, packing, ready (notifying the customer) and pickup", async () => {
      const orderId = await placeOrder([{ product: products[0], quantity: 2 }]);
      const base = `/api/v1/merchant/shops/${shopId}/orders/${orderId}`;

      const listed = await request(app.getHttpServer()).get(`/api/v1/merchant/shops/${shopId}/orders`).set(auth(member)).expect(200);
      expect(listed.body.data.orders).toEqual(expect.arrayContaining([expect.objectContaining({ id: orderId, status: "a-accepter", customerName: "Jane D." })]));

      const started = await request(app.getHttpServer()).patch(base).set(auth(member)).send({ status: "en-preparation" }).expect(200);
      expect(started.body.data.status).toBe("en-preparation");

      const tooEarly = await request(app.getHttpServer()).patch(base).set(auth(member)).send({ status: "pret" });
      expect(tooEarly.status).toBe(409);
      expect(tooEarly.body.code).toBe("ORDER_NOT_PACKED");

      const itemId: string = started.body.data.items[0].id;
      await request(app.getHttpServer()).patch(`${base}/items/${itemId}`).set(auth(member)).send({ isPacked: true }).expect(200);
      const ready = await request(app.getHttpServer()).patch(base).set(auth(member)).send({ status: "pret" }).expect(200);
      expect(ready.body.data.status).toBe("pret");

      const customerView = await request(app.getHttpServer()).get(`/api/v1/orders/${orderId}`).set(auth(customer)).expect(200);
      expect(customerView.body.data).toMatchObject({ status: "READY", preparerFirstName: "Moussa" });
      const notifications = await prisma.client.notification.findMany({ where: { userId: customer.userId, type: "pickup-reminder" } });
      expect(notifications.length).toBeGreaterThanOrEqual(1);

      const skipBack = await request(app.getHttpServer()).patch(base).set(auth(member)).send({ status: "en-preparation" });
      expect(skipBack.status).toBe(409);
      expect(skipBack.body.code).toBe("INVALID_ORDER_TRANSITION");

      // No code, no handover — and a wrong code is refused and logged on the order.
      await request(app.getHttpServer()).patch(base).set(auth(member)).send({ status: "termine" }).expect(400);
      const { pin } = await prisma.client.order.findUniqueOrThrow({ where: { id: orderId } });
      const wrongPin = pin === "000000" ? "111111" : "000000";
      const rejected = await request(app.getHttpServer()).patch(base).set(auth(member)).send({ status: "termine", pin: wrongPin });
      expect(rejected.status).toBe(400);
      expect(rejected.body.code).toBe("PICKUP_CODE_INVALID");

      const done = await request(app.getHttpServer()).patch(base).set(auth(member)).send({ status: "termine", pin }).expect(200);
      expect(done.body.data.status).toBe("termine");
      const events = await prisma.client.orderEvent.findMany({ where: { orderId }, orderBy: { createdAt: "asc" } });
      expect(events.map((event) => event.type)).toEqual(["PLACED", "ACCEPTED", "PREPARATION_STARTED", "READY", "PICKUP_PIN_REJECTED", "COMPLETED"]);
      expect(events.find((event) => event.type === "COMPLETED")).toMatchObject({ actor: "MERCHANT", actorUserId: member.userId });
      const paid = await prisma.client.order.findUniqueOrThrow({ where: { id: orderId } });
      expect(paid).toMatchObject({ status: "COMPLETED", isPaid: true });
    });

    it("puts the units back on the shelf when an order is refused", async () => {
      const before = await prisma.client.product.findUniqueOrThrow({ where: { id: products[1].id } });
      const orderId = await placeOrder([{ product: products[1], quantity: 3 }]);
      const reserved = await prisma.client.product.findUniqueOrThrow({ where: { id: products[1].id } });
      expect(reserved.stockQuantity).toBe(before.stockQuantity - 3);

      const refused = await request(app.getHttpServer())
        .patch(`/api/v1/merchant/shops/${shopId}/orders/${orderId}`)
        .set(auth(owner))
        .send({ status: "refuse", refusalReasonId: "rupture-stock" })
        .expect(200);
      expect(refused.body.data).toMatchObject({ status: "refuse", refusalReasonId: "rupture-stock" });
      const restocked = await prisma.client.product.findUniqueOrThrow({ where: { id: products[1].id } });
      expect(restocked.stockQuantity).toBe(before.stockQuantity);

      const customerView = await request(app.getHttpServer()).get(`/api/v1/orders/${orderId}`).set(auth(customer)).expect(200);
      expect(customerView.body.data).toMatchObject({ status: "CANCELLED", refusalReason: "RUPTURE_STOCK", cancelledBy: "MERCHANT", canCancel: false });
    });

    describe("order screens", () => {
      // These place a few more orders of the first product: give its units back for the catalog tests below.
      let initialStock = 0;
      beforeAll(async () => {
        initialStock = (await prisma.client.product.findUniqueOrThrow({ where: { id: products[0].id } })).stockQuantity;
        await prisma.client.product.update({ where: { id: products[0].id }, data: { stockQuantity: initialStock + 20 } });
      });
      afterAll(async () => {
        await prisma.client.product.update({ where: { id: products[0].id }, data: { stockQuantity: initialStock } });
      });

      it("exposes when an order was made ready and handed over, and by whom", async () => {
        const orderId = await placeOrder([{ product: products[0], quantity: 1 }]);
        const base = `/api/v1/merchant/shops/${shopId}/orders/${orderId}`;
        const fresh = await request(app.getHttpServer()).get(base).set(auth(member)).expect(200);
        expect(fresh.body.data).toMatchObject({ readyAtIso: null, closedAtIso: null, handedOverBy: null, packingPhotoUrl: null });
        await request(app.getHttpServer()).patch(`${base}/items/${fresh.body.data.items[0].id}`).set(auth(member)).send({ isPacked: true }).expect(200);
        const ready = await request(app.getHttpServer()).patch(base).set(auth(member)).send({ status: "pret" }).expect(200);
        expect(ready.body.data.readyAtIso).toEqual(expect.any(String));
        const { pin } = await prisma.client.order.findUniqueOrThrow({ where: { id: orderId } });
        const done = await request(app.getHttpServer()).patch(base).set(auth(owner)).send({ status: "termine", pin }).expect(200);
        expect(done.body.data).toMatchObject({ status: "termine", handedOverBy: "Awa", closedAtIso: expect.any(String) });
      });

      it("checks a pickup code before the handover, for one order or among the ready ones", async () => {
        const orderId = await placeOrder([{ product: products[0], quantity: 1 }]);
        const base = `/api/v1/merchant/shops/${shopId}/orders`;
        const check = (body: object) => request(app.getHttpServer()).post(`${base}/pickup-check`).set(auth(member)).send(body);
        const { pin } = await prisma.client.order.findUniqueOrThrow({ where: { id: orderId } });

        // Not ready yet: nothing to hand over.
        expect((await check({ pin, orderId })).body.code).toBe("ORDER_NOT_READY");
        const order = await request(app.getHttpServer()).get(`${base}/${orderId}`).set(auth(member)).expect(200);
        await request(app.getHttpServer()).patch(`${base}/${orderId}/items/${order.body.data.items[0].id}`).set(auth(member)).send({ isPacked: true }).expect(200);
        await request(app.getHttpServer()).patch(`${base}/${orderId}`).set(auth(member)).send({ status: "pret" }).expect(200);

        const wrongPin = pin === "000000" ? "111111" : "000000";
        const rejected = await check({ pin: wrongPin, orderId });
        expect(rejected.status).toBe(400);
        expect(rejected.body.code).toBe("PICKUP_CODE_INVALID");
        expect((await check({ pin, orderId }).expect(200)).body.data).toMatchObject({ id: orderId, status: "pret" });
        // Checking doesn't hand over.
        expect((await prisma.client.order.findUniqueOrThrow({ where: { id: orderId } })).status).toBe("READY");

        const found = await check({ pin });
        if (found.status === 200) expect(found.body.data.id).toBe(orderId);
        else expect(found.body.code).toBe("PICKUP_CODE_AMBIGUOUS"); // another ready test order drew the same code
        await request(app.getHttpServer()).post(`/api/v1/merchant/shops/${otherShopId}/orders/pickup-check`).set(auth(stranger)).send({ pin, orderId }).expect(404);
        await request(app.getHttpServer()).patch(`${base}/${orderId}`).set(auth(member)).send({ status: "termine", pin }).expect(200);
      });

      it("marks articles unavailable, tells the customer, and keeps the rest of the order going", async () => {
        const orderId = await placeOrder([
          { product: products[0], quantity: 1 },
          { product: products[1], quantity: 1 },
        ]);
        const base = `/api/v1/merchant/shops/${shopId}/orders/${orderId}`;
        const order = await request(app.getHttpServer()).get(base).set(auth(member)).expect(200);
        const [first, second] = order.body.data.items as Array<{ id: string; name: string }>;

        const everything = await request(app.getHttpServer())
          .post(`${base}/unavailable-items`)
          .set(auth(member))
          .send({ itemIds: [first.id, second.id] });
        expect(everything.status).toBe(409);
        expect(everything.body.code).toBe("ORDER_EMPTY");

        const before = await prisma.client.notification.count({ where: { userId: customer.userId } });
        const adjusted = await request(app.getHttpServer())
          .post(`${base}/unavailable-items`)
          .set(auth(member))
          .send({ itemIds: [first.id] })
          .expect(200);
        // Not accepted yet: marking articles missing doesn't accept the order.
        expect(adjusted.body.data.status).toBe("a-accepter");
        expect(adjusted.body.data.items.find((item: { id: string }) => item.id === first.id)).toMatchObject({ isAvailable: false, isPacked: false });
        expect(await prisma.client.notification.count({ where: { userId: customer.userId } })).toBe(before + 1);
        const event = await prisma.client.orderEvent.findFirst({ where: { orderId, type: "ITEMS_UNAVAILABLE" } });
        expect(event).toMatchObject({ actor: "MERCHANT", actorUserId: member.userId });

        // The incident filter finds it.
        const incidents = await request(app.getHttpServer()).get(`/api/v1/merchant/shops/${shopId}/orders?etat=incident`).set(auth(member)).expect(200);
        expect(incidents.body.data.orders.map((o: { id: string }) => o.id)).toContain(orderId);
        await request(app.getHttpServer())
          .post(`${base}/unavailable-items`)
          .set(auth(member))
          .send({ itemIds: [first.id] })
          .expect(400);
      });

      it("stores, replaces and removes the photo of the packed order", async () => {
        const orderId = await placeOrder([{ product: products[0], quantity: 1 }]);
        const base = `/api/v1/merchant/shops/${shopId}/orders/${orderId}`;
        const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
        await request(app.getHttpServer()).post(`${base}/packing-photo`).set(auth(member)).attach("file", Buffer.from("not an image"), "colis.png").expect(400);
        const stored = await request(app.getHttpServer()).post(`${base}/packing-photo`).set(auth(member)).attach("file", PNG, "colis.png").expect(200);
        expect(stored.body.data.packingPhotoUrl).toMatch(new RegExp(`^/media/public/shops/${shopId}/orders/.+\\.png$`));
        expect(stored.body.data.packingPhotoAtIso).toEqual(expect.any(String));

        const withPhoto = await request(app.getHttpServer()).get(`/api/v1/merchant/shops/${shopId}/orders?filtre=a-preparer`).set(auth(member)).expect(200);
        expect(withPhoto.body.data.orders.find((o: { id: string }) => o.id === orderId).packingPhotoUrl).toBe(stored.body.data.packingPhotoUrl);

        const removed = await request(app.getHttpServer()).delete(`${base}/packing-photo`).set(auth(member)).expect(200);
        expect(removed.body.data).toMatchObject({ packingPhotoUrl: null, packingPhotoAtIso: null });
      });

      it("filters by pickup slot and counts each slot", async () => {
        const today = await placeOrder([{ product: products[0], quantity: 1 }]);
        const later = await placeOrder([{ product: products[0], quantity: 1 }]);
        const inTenMinutes = new Date(Date.now() + 10 * 60_000);
        const inThreeDays = new Date(Date.now() + 3 * 24 * 3_600_000);
        await prisma.client.order.update({ where: { id: today }, data: { pickupStartAt: inTenMinutes } });
        await prisma.client.order.update({ where: { id: later }, data: { pickupStartAt: inThreeDays } });
        const list = (query: string) => request(app.getHttpServer()).get(`/api/v1/merchant/shops/${shopId}/orders?filtre=a-preparer&${query}`).set(auth(member)).expect(200);

        const urgent = await list("creneau=urgent");
        const ids = urgent.body.data.orders.map((o: { id: string }) => o.id);
        expect(ids).toContain(today);
        expect(ids).not.toContain(later);
        expect(urgent.body.data.slotCounts.urgent).toBe(urgent.body.data.totalCount);
        const all = await list("creneau=tous");
        expect(all.body.data.slotCounts.tous).toBe(all.body.data.totalCount);
        expect(all.body.data.orders.map((o: { id: string }) => o.id)).toEqual(expect.arrayContaining([today, later]));
        await request(app.getHttpServer()).get(`/api/v1/merchant/shops/${shopId}/orders?etat=nimporte`).set(auth(member)).expect(400);
      });
    });

    it("can't touch another shop's order", async () => {
      const orderId = await placeOrder([{ product: products[0], quantity: 1 }]);
      await request(app.getHttpServer()).patch(`/api/v1/merchant/shops/${otherShopId}/orders/${orderId}`).set(auth(stranger)).send({ status: "pret" }).expect(404);
    });
  });

  describe("public catalog", () => {
    it("lists, filters and pages a shop's products, and exposes a product with similar items", async () => {
      const page = await request(app.getHttpServer()).get(`/api/v1/shops/${SHOP}/products`).query({ rayon: "fruits", pageSize: 2 }).expect(200);
      expect(page.body.data).toMatchObject({ page: 1, pageSize: 2, totalCount: 3 });
      expect(page.body.data.products).toHaveLength(2);

      const lowStock = await request(app.getHttpServer()).get(`/api/v1/shops/${SHOP}/products`).query({ filter: "low-stock" }).expect(200);
      expect(lowStock.body.data.products.map((product: { slug: string }) => product.slug)).toEqual(["papaye"]);

      const detail = await request(app.getHttpServer()).get(`/api/v1/shops/${SHOP}/products/mangue`).expect(200);
      expect(detail.body.data.product).toMatchObject({ slug: "mangue", aisleSlug: "fruits", storeSlug: SHOP });

      await request(app.getHttpServer()).get(`/api/v1/shops/${SHOP}/products/nope`).expect(404);
    });

    it("ranks best-sellers from real order lines", async () => {
      const response = await request(app.getHttpServer()).get(`/api/v1/shops/${SHOP}/best-sellers`).expect(200);
      expect(response.body.data.bestSellers[0]).toMatchObject({ rank: 1, product: expect.objectContaining({ slug: "mangue" }) });
    });

    it("searches across active shops", async () => {
      const response = await request(app.getHttpServer()).get("/api/v1/products").query({ q: "papaye" }).expect(200);
      expect(response.body.data.products.map((product: { storeSlug: string }) => product.storeSlug)).toContain(SHOP);
    });
  });
});
