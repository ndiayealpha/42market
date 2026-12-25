import { readFileSync } from "node:fs";

import { HOME_PROMO_TEMPLATE_DEFINITIONS } from "@42markets/contracts";
import { createId } from "@paralleldrive/cuid2";

import { HomePromosService } from "../src/home-promos/home-promos.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { ZonesService } from "../src/zones/zones.service.js";
import { expectDbRejection, rolledBack, type RollbackTx } from "./helpers/rolled-back.js";

/** The migration's takeover statements: everything from its comment to the end of the file. */
const MIGRATION = readFileSync(new URL("../../../packages/db/prisma/migrations/20261224160000_home_promo_targets/migration.sql", import.meta.url), "utf8");
const TAKEOVER = MIGRATION.slice(MIGRATION.indexOf("-- Takeover"));

const CONTENT = { ...HOME_PROMO_TEMPLATE_DEFINITIONS.CUSTOM.defaults, title: "Fête des mangues", href: "/main/home" };
const RENNES = { lat: 48.11, lng: -1.68 };
const PARIS = { lat: 48.85, lng: 2.35 };
const DAY = 86_400_000;

/**
 * The home rail's targets and diffusion against the real schema (CHECKs,
 * foreign keys, PostGIS zones). Every test runs in a transaction that is
 * ALWAYS rolled back: the shared database is left exactly as it was.
 */
describe("home promo targets (database)", () => {
  const prisma = new PrismaService();
  afterAll(() => prisma.onModuleDestroy());

  /** The service on the transaction — `$transaction` (duplicate) joins it instead of opening another. */
  const serviceOn = (tx: RollbackTx) => {
    const client = new Proxy(tx, { get: (target, key) => (key === "$transaction" ? (work: (inner: RollbackTx) => unknown) => work(tx) : Reflect.get(target, key)) });
    const db = { client } as unknown as PrismaService;
    return new HomePromosService(db, new ZonesService(db));
  };

  const zoneId = async (tx: RollbackTx, slug: string) => (await tx.zone.findUniqueOrThrow({ where: { slug }, select: { id: true } })).id;

  /** A listed shop in `zone` (null: unplaced), with one product on promotion unless told otherwise. */
  async function seedShop(tx: RollbackTx, zone: string | null, product: { compareAtPrice?: number | null; stockQuantity?: number; promoEndsAt?: Date | null } = {}) {
    const shopId = createId();
    const categoryId = createId();
    const slug = `targets-${shopId}`;
    await tx.shop.create({
      data: { id: shopId, slug, name: `Shop ${slug}`, city: "Test", status: "ACTIVE", openedAt: new Date(), zoneId: zone, categories: { create: [{ id: categoryId, slug: "fruits", label: "Fruits" }] } },
    });
    const productId = createId();
    await tx.product.create({
      data: {
        id: productId,
        shopId,
        categoryId,
        slug: "mangue",
        name: "Mangue",
        packagingLabel: "la pièce",
        price: 2,
        compareAtPrice: product.compareAtPrice === undefined ? 3 : product.compareAtPrice,
        stockQuantity: product.stockQuantity ?? 4,
        promoEndsAt: product.promoEndsAt ?? null,
      },
    });
    return { shopId, productId, slug };
  }

  const insertPromo = (tx: RollbackTx, data: { content?: object; kind?: "SHOP" | "PRODUCT" | "LINK"; shopId?: string; productId?: string; scope?: "LOCAL" | "ZONES" | "NATIONAL" } = {}) => {
    const id = createId();
    return tx.homePromo.create({
      data: { id, template: "CUSTOM", status: "PUBLISHED", position: 1000, content: data.content ?? CONTENT, kind: data.kind, shopId: data.shopId, productId: data.productId, scope: data.scope },
    });
  };

  it("the takeover turns a block targeting an existing shop or product into a LOCAL one, and every other block into a national link", async () => {
    await rolledBack(prisma, async (tx) => {
      const { shopId, productId } = await seedShop(tx, null);
      const target = (value: unknown) => ({ ...CONTENT, target: value });
      const onShop = await insertPromo(tx, { content: target({ type: "SHOP", shopId }) });
      const onProduct = await insertPromo(tx, { content: target({ type: "PRODUCT", productId }) });
      const onMissingShop = await insertPromo(tx, { content: target({ type: "SHOP", shopId: "deleted-long-ago" }) });
      const onMissingProduct = await insertPromo(tx, { content: target({ type: "PRODUCT", productId: "deleted-long-ago" }) });
      const nulled = await insertPromo(tx, { content: target(null) });
      const never = await insertPromo(tx, { content: CONTENT });
      await tx.$executeRawUnsafe(TAKEOVER);

      const read = (id: string) => tx.homePromo.findUniqueOrThrow({ where: { id }, select: { kind: true, scope: true, shopId: true, productId: true, content: true } });
      expect(await read(onShop.id)).toMatchObject({ kind: "SHOP", scope: "LOCAL", shopId, productId: null });
      expect(await read(onProduct.id)).toMatchObject({ kind: "PRODUCT", scope: "LOCAL", productId, shopId: null });
      for (const untouched of [onMissingShop, onMissingProduct, nulled, never]) {
        expect(await read(untouched.id)).toMatchObject({ kind: "LINK", scope: "NATIONAL", shopId: null, productId: null });
      }
      // The JSON is left as it was: the old `target` stays in the column, just unread.
      expect((await read(onShop.id)).content).toMatchObject({ target: { type: "SHOP", shopId } });
    });
  });

  it("the database refuses an incoherent block and a delete from under one", async () => {
    await rolledBack(prisma, async (tx) => {
      const { shopId, productId } = await seedShop(tx, null);
      await expectDbRejection(tx, () => insertPromo(tx, { kind: "SHOP" }), "home_promos_kind_target_check");
      await expectDbRejection(tx, () => insertPromo(tx, { kind: "PRODUCT", productId, shopId }), "home_promos_kind_target_check");
      await expectDbRejection(tx, () => insertPromo(tx, { kind: "LINK", shopId }), "home_promos_kind_target_check");
      await expectDbRejection(tx, () => insertPromo(tx, { kind: "LINK", scope: "LOCAL" }), "home_promos_local_needs_target_check");
      await insertPromo(tx, { kind: "SHOP", shopId, scope: "LOCAL" });
      await insertPromo(tx, { kind: "PRODUCT", productId, scope: "ZONES" });
      await expectDbRejection(tx, () => tx.product.delete({ where: { id: productId } }), "home_promos_product_id_fkey");
      await expectDbRejection(tx, () => tx.shop.delete({ where: { id: shopId } }), "home_promos_shop_id_fkey");
    });
  });

  it("delivers by zone: national everywhere, local to the target shop's zone, the others to their chosen zones", async () => {
    await rolledBack(prisma, async (tx) => {
      const [rennes, paris] = [await zoneId(tx, "rennes"), await zoneId(tx, "paris")];
      await tx.homePromoSettings.upsert({ where: { id: "home" }, create: { id: "home", enabled: true }, update: { enabled: true } });
      const rennesShop = await seedShop(tx, rennes);
      const parisShop = await seedShop(tx, paris);
      const unplacedShop = await seedShop(tx, null);
      const nationalShop = await seedShop(tx, null);
      const service = serviceOn(tx);

      const national = await insertPromo(tx, { content: { ...CONTENT, title: "Campagne" } });
      const localShop = await insertPromo(tx, { kind: "SHOP", shopId: rennesShop.shopId, scope: "LOCAL" });
      const localProduct = await insertPromo(tx, { kind: "PRODUCT", productId: parisShop.productId, scope: "LOCAL" });
      const unplacedLocal = await insertPromo(tx, { kind: "SHOP", shopId: unplacedShop.shopId, scope: "LOCAL" });
      const nationalProduct = await insertPromo(tx, { kind: "PRODUCT", productId: nationalShop.productId, scope: "NATIONAL" });
      const inParis = await insertPromo(tx, { kind: "SHOP", shopId: rennesShop.shopId, scope: "ZONES" });
      await tx.homePromoZone.create({ data: { homePromoId: inParis.id, zoneId: paris } });

      const seen = async (visitor: { lat?: number; lng?: number }) => (await service.publicView(visitor)).promos.map((promo) => promo.id);
      const mine = [national, localShop, localProduct, unplacedLocal, nationalProduct, inParis].map((promo) => promo.id);
      const mineSeen = async (visitor: { lat?: number; lng?: number }) => (await seen(visitor)).filter((id) => mine.includes(id));

      // Campaigns first; the shop and product blocks (one per shop, so each of these has its own) rotate daily: compared as a set.
      const expectSeen = (seenIds: string[], campaign: string, others: string[]) => {
        expect(seenIds[0]).toBe(campaign);
        expect(seenIds.slice(1).sort()).toEqual([...others].sort());
      };
      expectSeen(await mineSeen(RENNES), national.id, [localShop.id, nationalProduct.id]);
      expectSeen(await mineSeen(PARIS), national.id, [localProduct.id, nationalProduct.id, inParis.id]);
      expectSeen(await mineSeen({}), national.id, [nationalProduct.id]);
      expectSeen(await mineSeen({ lat: 43.3, lng: 5.4 }), national.id, [nationalProduct.id]); // Marseille: no zone

      const response = (await service.publicView(PARIS)).promos.find((promo) => promo.id === localProduct.id);
      expect(response).toMatchObject({
        kind: "PRODUCT",
        content: { href: `/main/epiceries/${parisShop.slug}/produits/mangue` },
        product: { name: "Mangue", price: 2, compareAtPrice: 3, discountPercent: 33, shopSlug: parisShop.slug },
      });
    });
  });

  it("hides a product block without a displayable promotion, and a block of a shop that isn't listed", async () => {
    await rolledBack(prisma, async (tx) => {
      const rennes = await zoneId(tx, "rennes");
      await tx.homePromoSettings.upsert({ where: { id: "home" }, create: { id: "home", enabled: true }, update: { enabled: true } });
      const running = await seedShop(tx, rennes);
      const noPromo = await seedShop(tx, rennes, { compareAtPrice: null });
      const outOfStock = await seedShop(tx, rennes, { stockQuantity: 0 });
      const ended = await seedShop(tx, rennes, { promoEndsAt: new Date(Date.now() - DAY) });
      const closed = await seedShop(tx, rennes);
      await tx.shop.update({ where: { id: closed.shopId }, data: { status: "SUSPENDED" } });
      const withdrawn = await seedShop(tx, rennes);
      await tx.product.update({ where: { id: withdrawn.productId }, data: { isActive: false } });

      const blocks = {
        running: await insertPromo(tx, { kind: "PRODUCT", productId: running.productId, scope: "LOCAL" }),
        noPromo: await insertPromo(tx, { kind: "PRODUCT", productId: noPromo.productId, scope: "LOCAL" }),
        outOfStock: await insertPromo(tx, { kind: "PRODUCT", productId: outOfStock.productId, scope: "LOCAL" }),
        ended: await insertPromo(tx, { kind: "PRODUCT", productId: ended.productId, scope: "LOCAL" }),
        closedShop: await insertPromo(tx, { kind: "SHOP", shopId: closed.shopId, scope: "LOCAL" }),
        closedShopProduct: await insertPromo(tx, { kind: "PRODUCT", productId: closed.productId, scope: "LOCAL" }),
        withdrawn: await insertPromo(tx, { kind: "PRODUCT", productId: withdrawn.productId, scope: "LOCAL" }),
      };
      const service = serviceOn(tx);
      const ids = Object.values(blocks).map((block) => block.id);
      const visible = (await service.publicView(RENNES)).promos.map((promo) => promo.id).filter((id) => ids.includes(id));
      expect(visible).toEqual([blocks.running.id]);

      // The admin sees every block, with the reason it is hidden.
      const admin = (await service.adminView()).promos;
      const reason = (key: keyof typeof blocks) => admin.find((promo) => promo.id === blocks[key].id);
      expect(reason("running")).toMatchObject({ kind: "PRODUCT", scope: "LOCAL", visibility: "LIVE", targetInfo: { available: true, unavailableReason: null, shop: { zone: { name: "Rennes" } } } });
      expect(reason("noPromo")).toMatchObject({ visibility: "UNAVAILABLE", targetInfo: { unavailableReason: "NO_PROMO", product: { promotion: null } } });
      expect(reason("outOfStock")?.targetInfo?.unavailableReason).toBe("OUT_OF_STOCK");
      expect(reason("ended")?.targetInfo?.unavailableReason).toBe("PROMO_ENDED");
      expect(reason("closedShop")?.targetInfo?.unavailableReason).toBe("SHOP_NOT_LISTED");
      expect(reason("closedShopProduct")?.targetInfo?.unavailableReason).toBe("SHOP_NOT_LISTED");
      expect(reason("withdrawn")?.targetInfo?.unavailableReason).toBe("PRODUCT_INACTIVE");
    });
  });

  it("saves, reads and duplicates a block's targeting, and checks it on the way in", async () => {
    await rolledBack(prisma, async (tx) => {
      const [rennes, paris] = [await zoneId(tx, "rennes"), await zoneId(tx, "paris")];
      const { shopId, productId, slug } = await seedShop(tx, rennes);
      const service = serviceOn(tx);
      const draft = await service.create("CUSTOM");
      expect(draft).toMatchObject({ kind: "LINK", scope: "NATIONAL", zones: [], targetInfo: null });
      const content = { ...CONTENT, href: "/main/home" };

      // A product block: stored as its product, its link is the product's page.
      const asProduct = await service.update(draft.id, { content, targeting: { target: { kind: "PRODUCT", productId }, delivery: { scope: "LOCAL" } } });
      expect(asProduct).toMatchObject({ kind: "PRODUCT", scope: "LOCAL", content: { href: `/main/epiceries/${slug}/produits/mangue` }, targetInfo: { product: { id: productId, price: 2 } } });
      expect(await tx.homePromo.findUniqueOrThrow({ where: { id: draft.id }, select: { shopId: true, productId: true } })).toEqual({ shopId: null, productId });
      // The product itself is untouched.
      expect(await tx.product.findUniqueOrThrow({ where: { id: productId }, select: { price: true, compareAtPrice: true } })).toEqual({ price: 2, compareAtPrice: 3 });

      // Switching to chosen zones, then a copy keeps them.
      const zoned = await service.update(draft.id, { targeting: { target: { kind: "SHOP", shopId }, delivery: { scope: "ZONES", zoneIds: [paris, rennes] } } });
      expect(zoned).toMatchObject({ kind: "SHOP", scope: "ZONES", content: { href: `/main/epiceries/${slug}` } });
      expect(zoned.zones.map((zone) => zone.name)).toEqual(["Paris", "Rennes"]);
      const copy = await service.duplicate(draft.id);
      expect(copy).toMatchObject({ status: "DRAFT", kind: "SHOP", scope: "ZONES", position: zoned.position + 1 });
      expect(copy.zones.map((zone) => zone.id).sort()).toEqual([paris, rennes].sort());

      // Back to a free link shown to everyone: the zones go.
      const free = await service.update(draft.id, { content: { ...content, href: "/main/recettes" }, targeting: { target: { kind: "LINK" }, delivery: { scope: "NATIONAL" } } });
      expect(free).toMatchObject({ kind: "LINK", scope: "NATIONAL", zones: [], targetInfo: null, content: { href: "/main/recettes" } });

      // Refused: unknown target, unknown or inactive zones — and nothing changed.
      await expect(service.update(draft.id, { targeting: { target: { kind: "SHOP", shopId: "nope" }, delivery: { scope: "LOCAL" } } })).rejects.toMatchObject({ response: { code: "TARGET_NOT_FOUND" } });
      await expect(service.update(draft.id, { targeting: { target: { kind: "LINK" }, delivery: { scope: "ZONES", zoneIds: ["nope"] } } })).rejects.toMatchObject({ response: { code: "ZONE_NOT_FOUND" } });
      await tx.zone.update({ where: { id: paris }, data: { isActive: false } });
      await expect(service.update(draft.id, { targeting: { target: { kind: "LINK" }, delivery: { scope: "ZONES", zoneIds: [paris] } } })).rejects.toMatchObject({ response: { code: "NO_ACTIVE_ZONE" } });
      expect(await tx.homePromo.findUniqueOrThrow({ where: { id: draft.id }, select: { kind: true, scope: true } })).toEqual({ kind: "LINK", scope: "NATIONAL" });
    });
  });

  it("the admin pickers list a shop's own products only, with their promotion", async () => {
    await rolledBack(prisma, async (tx) => {
      const rennes = await zoneId(tx, "rennes");
      const mine = await seedShop(tx, rennes);
      const other = await seedShop(tx, rennes);
      const service = serviceOn(tx);
      const products = await service.searchProducts({ q: "", shopId: mine.shopId });
      expect(products).toEqual([expect.objectContaining({ id: mine.productId, shopId: mine.shopId, unavailableReason: null, promotion: expect.objectContaining({ price: 2, compareAtPrice: 3, discountPercent: 33 }) })]);
      expect(products.map((product) => product.id)).not.toContain(other.productId);
      expect(await service.searchProducts({ q: "introuvable", shopId: mine.shopId })).toEqual([]);
      expect(await service.searchShops({ q: mine.slug })).toEqual([expect.objectContaining({ id: mine.shopId, zone: expect.objectContaining({ name: "Rennes" }) })]);
    });
  });
});
