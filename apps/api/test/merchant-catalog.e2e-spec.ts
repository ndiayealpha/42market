import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { catalogSearchTextOf } from "@42markets/contracts";
import { createId } from "@paralleldrive/cuid2";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { createTestShop, deleteTestShop, deleteTestUsers } from "./helpers/shop-fixture.js";

const SHOP_A = "e2e-catalog-a";
const SHOP_B = "e2e-catalog-b";
/** Unique per run: names, brands and barcodes never collide with the demo data or a previous run. */
const RUN = `zq${Date.now().toString(36)}`;

/** A valid EAN-13 in the GS1 in-store range (20–29), unique to this run. */
function ean13(seed: number): string {
  const body = `2${String(Date.now()).slice(-7)}${String(seed).padStart(4, "0")}`;
  const sum = [...body].reverse().reduce((total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 3 : 1), 0);
  return `${body}${(10 - (sum % 10)) % 10}`;
}

describe("Merchant global catalog (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentEmails: SentEmail[] = [];
  const emails = {
    ownerA: "e2e-catalog-owner-a@example.com",
    memberA: "e2e-catalog-member-a@example.com",
    ownerB: "e2e-catalog-owner-b@example.com",
  };
  let ownerA: { accessToken: string };
  let memberA: { accessToken: string };
  let ownerB: { accessToken: string };
  let shopA: string;
  let shopB: string;
  const bissap = {
    id: createId(),
    reference: `42M-T${RUN.toUpperCase()}A`,
    gtin: ean13(1),
    name: `Bissap Séché ${RUN}`,
    brand: `Maison ${RUN}`,
  };
  const gingembre = {
    id: createId(),
    reference: `42M-T${RUN.toUpperCase()}B`,
    name: `Gingembre moulu ${RUN}`,
    brand: null,
  };

  const auth = (user: { accessToken: string }) => ({
    Authorization: `Bearer ${user.accessToken}`,
  });
  const api = (shopId: string) => `/api/v1/merchant/shops/${shopId}`;
  const search = (shopId: string, user: { accessToken: string }, q: string, extra: Record<string, string | number> = {}) =>
    request(app.getHttpServer())
      .get(`${api(shopId)}/catalog`)
      .query({ q, ...extra })
      .set(auth(user));

  beforeAll(async () => {
    const mailerMock: Partial<MailerService> = {
      sendVerificationEmail: async (to, _firstName, token) => {
        sentEmails.push({ to, token, kind: "verify" });
      },
      sendPasswordResetEmail: async () => {},
    };
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MailerService)
      .useValue(mailerMock)
      .compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = moduleFixture.get(PrismaService);

    await deleteTestShop(prisma, SHOP_A);
    await deleteTestShop(prisma, SHOP_B);
    await deleteTestUsers(prisma, Object.values(emails));
    ownerA = await registerAndLogin(app, sentEmails, { email: emails.ownerA });
    memberA = await registerAndLogin(app, sentEmails, {
      email: emails.memberA,
    });
    ownerB = await registerAndLogin(app, sentEmails, { email: emails.ownerB });
    const a = await registerShops();
    shopA = a.shopA;
    shopB = a.shopB;

    for (const sheet of [
      { ...bissap, categorySlug: "boissons", packagingLabel: "sachet 200 g" },
      {
        ...gingembre,
        gtin: null,
        categorySlug: "epices",
        packagingLabel: "pot 100 g",
      },
    ]) {
      await prisma.client.catalogProduct.create({
        data: { ...sheet, searchText: catalogSearchTextOf(sheet) },
      });
    }
  });

  async function registerShops() {
    const [ownerAUser, memberAUser, ownerBUser] = await Promise.all(
      [emails.ownerA, emails.memberA, emails.ownerB].map((email) =>
        prisma.client.user.findUniqueOrThrow({
          where: { email },
          select: { id: true },
        })
      )
    );
    const a = await createTestShop(prisma, {
      slug: SHOP_A,
      members: [
        { userId: ownerAUser.id, role: "OWNER" },
        { userId: memberAUser.id, role: "MEMBER" },
      ],
    });
    const b = await createTestShop(prisma, {
      slug: SHOP_B,
      members: [{ userId: ownerBUser.id, role: "OWNER" }],
    });
    return { shopA: a.shopId, shopB: b.shopId };
  }

  afterAll(async () => {
    await deleteTestShop(prisma, SHOP_A);
    await deleteTestShop(prisma, SHOP_B);
    await prisma.client.catalogProduct.deleteMany({
      where: {
        OR: [{ name: { contains: RUN } }, { brand: { contains: RUN } }],
      },
    });
    await deleteTestUsers(prisma, Object.values(emails));
    await app.close();
  });

  describe("search", () => {
    it("finds by name, ignoring accents and case", async () => {
      const response = await search(shopA, ownerA, `BISSAP seche ${RUN}`).expect(200);
      expect(response.body.data.items.map((item: { id: string }) => item.id)).toEqual([bissap.id]);
      expect(response.body.data.items[0]).toMatchObject({
        name: bissap.name,
        brand: bissap.brand,
        categoryLabel: "Boissons",
        inShop: null,
      });
    });

    it("finds by brand", async () => {
      const response = await search(shopA, ownerA, `maison ${RUN}`).expect(200);
      expect(response.body.data.items.map((item: { id: string }) => item.id)).toEqual([bissap.id]);
    });

    it("finds by barcode (as a scanner or a label types it) and by reference", async () => {
      const spaced = `${bissap.gtin.slice(0, 1)} ${bissap.gtin.slice(1, 7)} ${bissap.gtin.slice(7)}`;
      const byBarcode = await search(shopA, ownerA, spaced).expect(200);
      expect(byBarcode.body.data.items[0].id).toBe(bissap.id);
      const byReference = await search(shopA, ownerA, bissap.reference.toLowerCase()).expect(200);
      expect(byReference.body.data.items[0].id).toBe(bissap.id);
    });

    it("pages the results and filters by aisle", async () => {
      const first = await search(shopA, ownerA, RUN, { limit: 1 }).expect(200);
      expect(first.body.data).toMatchObject({ totalCount: 2, nextCursor: 1 });
      const second = await search(shopA, ownerA, RUN, {
        limit: 1,
        cursor: 1,
      }).expect(200);
      expect(second.body.data.nextCursor).toBeNull();
      expect(second.body.data.items[0].id).not.toBe(first.body.data.items[0].id);
      const epices = await search(shopA, ownerA, RUN, {
        rayon: "epices",
      }).expect(200);
      expect(epices.body.data.items.map((item: { id: string }) => item.id)).toEqual([gingembre.id]);
    });

    it("returns an empty page, not an error, when nothing matches", async () => {
      const response = await search(shopA, ownerA, `introuvable ${RUN} xyz`).expect(200);
      expect(response.body.data).toMatchObject({
        items: [],
        totalCount: 0,
        nextCursor: null,
      });
    });

    it("treats % and _ literally", async () => {
      const response = await search(shopA, ownerA, `${RUN}%`).expect(200);
      expect(response.body.data.totalCount).toBe(0);
    });
  });

  describe("adding an existing product", () => {
    it("lists it at the shop's price, sold out when no stock is given, and marks it in the search", async () => {
      const added = await request(app.getHttpServer())
        .post(`${api(shopA)}/products/from-catalog`)
        .set(auth(ownerA))
        .send({ catalogProductId: bissap.id, priceCents: 250 })
        .expect(201);
      expect(added.body.data.reusedExisting).toBe(false);
      expect(added.body.data.product).toMatchObject({
        catalogProductId: bissap.id,
        reference: bissap.reference,
        gtin: bissap.gtin,
        brand: bissap.brand,
        name: bissap.name,
        aisleSlug: "boissons",
        price: 2.5,
        priceCents: 250,
        stockQuantity: 0,
        isActive: true,
        status: "out-of-stock",
      });

      const found = await search(shopA, ownerA, bissap.gtin).expect(200);
      expect(found.body.data.items[0].inShop).toEqual({
        productId: added.body.data.product.id,
        priceCents: 250,
        stockQuantity: 0,
        isActive: true,
      });
      // Shop B sees the same sheet, not listed in its own shop.
      const other = await search(shopB, ownerB, bissap.gtin).expect(200);
      expect(other.body.data.items[0].inShop).toBeNull();
    });

    it("refuses the same product twice in a shop, even on a double click", async () => {
      const again = await request(app.getHttpServer())
        .post(`${api(shopA)}/products/from-catalog`)
        .set(auth(ownerA))
        .send({ catalogProductId: bissap.id, priceCents: 300 });
      expect(again.status).toBe(409);
      expect(again.body.code).toBe("PRODUCT_ALREADY_IN_SHOP");

      const racing = await Promise.all(
        [1, 2].map(() =>
          request(app.getHttpServer())
            .post(`${api(shopA)}/products/from-catalog`)
            .set(auth(ownerA))
            .send({
              catalogProductId: gingembre.id,
              priceCents: 180,
              stockQuantity: 4,
            })
        )
      );
      expect(racing.map((response) => response.status).sort()).toEqual([201, 409]);
      expect(
        await prisma.client.product.count({
          where: { shopId: shopA, catalogProductId: gingembre.id },
        })
      ).toBe(1);
    });

    it("files it under the shop's aisle of the same name, adding a missing standard aisle", async () => {
      // The fixture shop only had "fruits": the gingembre (épices) brought the standard "Épices" aisle back.
      const aisle = await prisma.client.shopCategory.findUnique({
        where: { shopId_slug: { shopId: shopA, slug: "epices" } },
      });
      expect(aisle).toMatchObject({ label: "Épices" });
    });

    it("validates amounts on the server", async () => {
      const post = (body: Record<string, unknown>) =>
        request(app.getHttpServer())
          .post(`${api(shopB)}/products/from-catalog`)
          .set(auth(ownerB))
          .send({ catalogProductId: bissap.id, ...body });
      for (const body of [
        { priceCents: 0 },
        { priceCents: 2.5 },
        { priceCents: -100 },
        { priceCents: 100, stockQuantity: -1 },
        { priceCents: 100, stockQuantity: 1.5 },
        {},
      ]) {
        expect((await post(body)).status).toBe(400);
      }
      await request(app.getHttpServer())
        .post(`${api(shopB)}/products/from-catalog`)
        .set(auth(ownerB))
        .send({ catalogProductId: "nope", priceCents: 100 })
        .expect(404);
    });
  });

  describe("creating a missing product", () => {
    const barcode = ean13(2);
    let sheetId: string;

    it("creates the global sheet and the shop's listing together", async () => {
      const created = await request(app.getHttpServer())
        .post(`${api(shopA)}/products`)
        .set(auth(ownerA))
        .send({
          name: `Attiéké ${RUN}`,
          brand: `Abidjan ${RUN}`,
          categorySlug: "feculents",
          packagingLabel: "sachet 1 kg",
          gtin: barcode,
          priceCents: 399,
          stockQuantity: 12,
          sku: "RAYON-3",
        })
        .expect(201);
      expect(created.body.data.reusedExisting).toBe(false);
      expect(created.body.data.product).toMatchObject({
        name: `Attiéké ${RUN}`,
        priceCents: 399,
        stockQuantity: 12,
        sku: "RAYON-3",
        gtin: barcode,
        aisleSlug: "feculents",
      });
      sheetId = created.body.data.catalogProduct.id;
      const sheet = await prisma.client.catalogProduct.findUniqueOrThrow({
        where: { id: sheetId },
      });
      expect(sheet).toMatchObject({
        gtin: barcode,
        createdByShopId: shopA,
        brand: `Abidjan ${RUN}`,
      });
      expect(sheet.reference).toMatch(/^42M-[2-9A-Z]{8}$/);
      // The shop's internal reference stays on its listing.
      expect(sheet).not.toHaveProperty("sku");
    });

    it("reuses the sheet when another shop creates the same barcode — without changing it", async () => {
      const created = await request(app.getHttpServer())
        .post(`${api(shopB)}/products`)
        .set(auth(ownerB))
        .send({
          name: "Autre nom",
          categorySlug: "epices",
          packagingLabel: "autre",
          gtin: barcode,
          priceCents: 450,
        })
        .expect(201);
      expect(created.body.data.reusedExisting).toBe(true);
      expect(created.body.data.catalogProduct.id).toBe(sheetId);
      expect(created.body.data.product).toMatchObject({
        name: `Attiéké ${RUN}`,
        priceCents: 450,
        aisleSlug: "feculents",
      });
      expect(await prisma.client.catalogProduct.count({ where: { gtin: barcode } })).toBe(1);
    });

    it("reuses the sheet on the same name + brand + packaging (case-insensitive) without a barcode", async () => {
      const created = await request(app.getHttpServer())
        .post(`${api(shopB)}/products`)
        .set(auth(ownerB))
        .send({
          name: gingembre.name.toUpperCase(),
          categorySlug: "epices",
          packagingLabel: "POT 100 G",
          priceCents: 200,
        })
        .expect(201);
      expect(created.body.data).toMatchObject({
        reusedExisting: true,
        catalogProduct: { id: gingembre.id },
      });
    });

    it("refuses a product the shop already sells, and an invalid barcode", async () => {
      const again = await request(app.getHttpServer())
        .post(`${api(shopA)}/products`)
        .set(auth(ownerA))
        .send({
          name: "x y",
          categorySlug: "fruits",
          packagingLabel: "x",
          gtin: barcode,
          priceCents: 100,
        });
      expect(again.status).toBe(409);
      expect(again.body.code).toBe("PRODUCT_ALREADY_IN_SHOP");

      const wrongCheckDigit = `${barcode.slice(0, 12)}${(Number(barcode[12]) + 1) % 10}`;
      const invalid = await request(app.getHttpServer())
        .post(`${api(shopA)}/products`)
        .set(auth(ownerA))
        .send({
          name: `Faux ${RUN}`,
          categorySlug: "fruits",
          packagingLabel: "x",
          gtin: wrongCheckDigit,
          priceCents: 100,
        });
      expect(invalid.status).toBe(400);
      expect(invalid.body.code).toBe("INVALID_GTIN");
      expect(
        await prisma.client.catalogProduct.count({
          where: { name: `Faux ${RUN}` },
        })
      ).toBe(0);

      const missingPrice = await request(app.getHttpServer())
        .post(`${api(shopA)}/products`)
        .set(auth(ownerA))
        .send({
          name: `Sans prix ${RUN}`,
          categorySlug: "fruits",
          packagingLabel: "x",
        });
      expect(missingPrice.status).toBe(400);
    });
  });

  describe("editing and removing a listing", () => {
    async function listingOf(shopId: string, catalogProductId: string) {
      return prisma.client.product.findFirstOrThrow({
        where: { shopId, catalogProductId },
      });
    }

    it("changes price, stock and availability of this shop only — never the sheet nor another shop", async () => {
      const mine = await listingOf(shopA, gingembre.id);
      const theirs = await listingOf(shopB, gingembre.id);
      const sheetBefore = await prisma.client.catalogProduct.findUniqueOrThrow({
        where: { id: gingembre.id },
      });
      const url = `${api(shopA)}/products/${mine.id}`;

      await request(app.getHttpServer()).patch(url).set(auth(ownerA)).send({ priceCents: 199 }).expect(200);
      await request(app.getHttpServer()).patch(url).set(auth(ownerA)).send({ stockQuantity: 25 }).expect(200);
      const soldOut = await request(app.getHttpServer()).patch(url).set(auth(ownerA)).send({ isActive: false }).expect(200);
      expect(soldOut.body.data).toMatchObject({
        priceCents: 199,
        price: 1.99,
        stockQuantity: 25,
        isActive: false,
        status: "out-of-stock",
      });

      // Reloaded from the API: persisted.
      const reloaded = await request(app.getHttpServer()).get(url).set(auth(ownerA)).expect(200);
      expect(reloaded.body.data).toMatchObject({
        priceCents: 199,
        stockQuantity: 25,
        isActive: false,
      });

      expect(await listingOf(shopB, gingembre.id)).toMatchObject({
        price: theirs.price,
        stockQuantity: theirs.stockQuantity,
        isActive: theirs.isActive,
      });
      expect(
        await prisma.client.catalogProduct.findUniqueOrThrow({
          where: { id: gingembre.id },
        })
      ).toEqual(sheetBefore);
    });

    it("rejects prices with more than 2 decimals, and sheet edits on a linked listing", async () => {
      const mine = await listingOf(shopA, gingembre.id);
      const url = `${api(shopA)}/products/${mine.id}`;
      await request(app.getHttpServer()).patch(url).set(auth(ownerA)).send({ price: 1.999 }).expect(400);

      const locked = await request(app.getHttpServer()).patch(url).set(auth(ownerA)).send({ name: "Renommé", priceCents: 150 });
      expect(locked.status).toBe(400);
      expect(locked.body.code).toBe("CATALOG_FIELDS_LOCKED");
      expect(locked.body.fieldErrors).toEqual([expect.objectContaining({ field: "name" })]);
      expect((await listingOf(shopA, gingembre.id)).price).toBe(1.99);
      // Sending the unchanged value back (a full form) is fine.
      await request(app.getHttpServer()).patch(url).set(auth(ownerA)).send({ name: mine.name, priceCents: 150 }).expect(200);
    });

    it("removes the listing only: the sheet stays, other shops keep theirs, and it can be added again", async () => {
      const mine = await listingOf(shopA, gingembre.id);
      await request(app.getHttpServer())
        .delete(`${api(shopA)}/products/${mine.id}`)
        .set(auth(ownerA))
        .expect(200);

      expect(
        await prisma.client.catalogProduct.findUnique({
          where: { id: gingembre.id },
        })
      ).not.toBeNull();
      expect(
        await prisma.client.product.count({
          where: { shopId: shopB, catalogProductId: gingembre.id },
        })
      ).toBe(1);
      const found = await search(shopA, ownerA, gingembre.name).expect(200);
      expect(found.body.data.items[0].inShop).toBeNull();
      await request(app.getHttpServer())
        .post(`${api(shopA)}/products/from-catalog`)
        .set(auth(ownerA))
        .send({ catalogProductId: gingembre.id, priceCents: 210 })
        .expect(201);
    });
  });

  describe("permissions", () => {
    it("lets a member search but not add, create or edit", async () => {
      await search(shopA, memberA, RUN).expect(200);
      await request(app.getHttpServer())
        .get(`${api(shopA)}/catalog/${bissap.id}`)
        .set(auth(memberA))
        .expect(200);
      await request(app.getHttpServer())
        .post(`${api(shopA)}/products/from-catalog`)
        .set(auth(memberA))
        .send({ catalogProductId: bissap.id, priceCents: 100 })
        .expect(403);
      await request(app.getHttpServer())
        .post(`${api(shopA)}/products`)
        .set(auth(memberA))
        .send({
          name: `Membre ${RUN}`,
          categorySlug: "fruits",
          packagingLabel: "x",
          priceCents: 100,
        })
        .expect(403);
      const mine = await listingOf(shopA, bissap.id);
      await request(app.getHttpServer())
        .patch(`${api(shopA)}/products/${mine.id}`)
        .set(auth(memberA))
        .send({ priceCents: 1 })
        .expect(403);
    });

    it("hides a shop's catalog from other shops, even with its product ids", async () => {
      await search(shopA, ownerB, RUN).expect(404);
      const mine = await listingOf(shopA, bissap.id);
      await request(app.getHttpServer())
        .patch(`${api(shopB)}/products/${mine.id}`)
        .set(auth(ownerB))
        .send({ priceCents: 1 })
        .expect(404);
      await request(app.getHttpServer())
        .delete(`${api(shopB)}/products/${mine.id}`)
        .set(auth(ownerB))
        .expect(404);
      expect((await listingOf(shopA, bissap.id)).price).toBe(2.5);
      await request(app.getHttpServer())
        .get(`${api(shopA)}/catalog`)
        .expect(401);
    });

    async function listingOf(shopId: string, catalogProductId: string) {
      return prisma.client.product.findFirstOrThrow({
        where: { shopId, catalogProductId },
      });
    }
  });
});
