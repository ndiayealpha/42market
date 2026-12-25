import { catalogSearchTextOf, STANDARD_AISLES } from "@42markets/contracts";
import { createId } from "@paralleldrive/cuid2";
import { argon2id, hash } from "argon2";
import { createHash } from "node:crypto";

import { prisma } from "../src/client.js";
import { LOIRIVOIRE_PRODUCTS } from "./seed-data.js";
import { SEED_RECIPES, upsertSeedRecipes } from "./seed-recipes.js";

/**
 * Demo data — idempotent: every row has a stable id or natural key and is
 * written with `upsert`, so re-running never duplicates anything. It only
 * ever touches the demo rows below (never deletes or rewrites anything
 * else), so it's safe on a database that also holds real data.
 *
 * Accounts (password for all: Password123! — demo only):
 *   customer@42markets.dev  Jane — customer only, with orders/favorites/cart
 *   merchant@42markets.dev  Amadou — a normal personal account that also
 *                           OWNS LoirIvoire (active) and "Saveurs d'Afrique"
 *                           (pending review): personal + merchant spaces
 *   staff@42markets.dev     Fatou — MEMBER of LoirIvoire (orders only)
 *   admin@42markets.dev     platform admin
 */

const DEMO_PASSWORD_HASH = await hash("Password123!", { type: argon2id });
const now = new Date();
const daysFromNow = (days: number) => new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
const hoursFromNow = (hours: number) => new Date(now.getTime() + hours * 60 * 60 * 1000);

/** Real Saint-Étienne coordinates (Bellevue neighborhood) for the example épicerie. */
const LOIRIVOIRE = { lat: 45.424, lng: 4.389 };

async function upsertUser(input: { email: string; firstName: string; lastName: string; role: "CUSTOMER" | "ADMIN" }) {
  return prisma.user.upsert({
    where: { email: input.email },
    // `role` is re-asserted: the merchant demo account used to be MERCHANT,
    // a role that no longer grants anything (access comes from ShopMember).
    update: { role: input.role },
    create: {
      id: createId(),
      email: input.email,
      passwordHash: DEMO_PASSWORD_HASH,
      firstName: input.firstName,
      lastName: input.lastName,
      role: input.role,
      emailVerified: true,
      emailVerifiedAt: now,
    },
  });
}

async function upsertAisles(shopId: string) {
  const bySlug = new Map<string, string>();
  for (const [position, aisle] of STANDARD_AISLES.entries()) {
    const data = {
      label: aisle.label,
      hint: aisle.hint,
      variant: aisle.variant ?? ("DEFAULT" as const),
      promoSectionTitle: aisle.promoSectionTitle ?? null,
      position,
    };
    const row = await prisma.shopCategory.upsert({
      where: { shopId_slug: { shopId, slug: aisle.slug } },
      update: data,
      create: { id: createId(), shopId, slug: aisle.slug, ...data },
    });
    bySlug.set(aisle.slug, row.id);
  }
  return bySlug;
}

async function upsertMember(shopId: string, userId: string, role: "OWNER" | "MANAGER" | "MEMBER") {
  await prisma.shopMember.upsert({
    where: { shopId_userId: { shopId, userId } },
    update: { role },
    create: { id: createId(), shopId, userId, role },
  });
}

async function main() {
  const admin = await upsertUser({ email: "admin@42markets.dev", firstName: "Admin", lastName: "42Markets", role: "ADMIN" });
  const customer = await upsertUser({ email: "customer@42markets.dev", firstName: "Jane", lastName: "Doe", role: "CUSTOMER" });
  const merchant = await upsertUser({ email: "merchant@42markets.dev", firstName: "Amadou", lastName: "Diop", role: "CUSTOMER" });
  const staff = await upsertUser({ email: "staff@42markets.dev", firstName: "Fatou", lastName: "Koné", role: "CUSTOMER" });

  // ── LoirIvoire: the one ACTIVE (public) shop ─────────────────────────────
  const shopData = {
    name: "LoirIvoire",
    status: "ACTIVE" as const,
    description: "Spécialités Côte d'Ivoire & Afrique de l'Ouest",
    imageUrl: "/store-header-tomatoes.jpg",
    imageFit: "COVER" as const,
    galleryImageUrls: ["/souk-des-saveurs.jpg", "/promo-banner-market.jpg"],
    isIndependent: true,
    rating: 4.8,
    reviewCount: 124,
    pickupMinutes: 10,
    phone: "04 77 32 18 40",
    street: "32 rue des docteurs Charcot",
    postalCode: "42100",
    city: "Saint-Étienne",
    neighborhood: "Bellevue",
    openingHours: {
      mon: { open: "08:00", close: "19:30" },
      tue: { open: "08:00", close: "19:30" },
      wed: { open: "08:00", close: "19:30" },
      thu: { open: "08:00", close: "19:30" },
      fri: { open: "08:00", close: "19:30" },
      sat: { open: "08:00", close: "19:30" },
    },
    promoLabel: "-10% sur les en-cas",
    promoIcon: "🎫",
    promoTone: "DANGER" as const,
  };
  const shop = await prisma.shop.upsert({
    where: { slug: "loirivoire" },
    update: shopData,
    // Opened on creation only: a re-seed never re-opens a shop the team paused or closed.
    create: { id: createId(), slug: "loirivoire", ...shopData, openedAt: new Date() },
  });
  // `location` is Unsupported("geography(...)") — invisible to the generated
  // Client; set via raw SQL. Idempotent: overwrites the same row.
  await prisma.$executeRaw`
    UPDATE shops SET location = ST_SetSRID(ST_MakePoint(${LOIRIVOIRE.lng}, ${LOIRIVOIRE.lat}), 4326)
    WHERE id = ${shop.id}
  `;
  // The zones migration seeds Saint-Étienne; a re-seed never moves a shop the team placed elsewhere.
  await prisma.$executeRaw`
    UPDATE shops SET zone_id = (SELECT id FROM zones WHERE slug = 'saint-etienne')
    WHERE id = ${shop.id} AND zone_id IS NULL
  `;
  await upsertMember(shop.id, merchant.id, "OWNER");
  await upsertMember(shop.id, staff.id, "MEMBER");
  const aisles = await upsertAisles(shop.id);

  // ── Products ─────────────────────────────────────────────────────────────
  const productIds = new Map<string, string>();
  for (const product of LOIRIVOIRE_PRODUCTS) {
    const id = `prd_${product.slug}`;
    const categoryId = aisles.get(product.aisle);
    if (!categoryId) throw new Error(`Unknown aisle ${product.aisle}`);
    // The product's global reference sheet — same id and reference as the
    // global_catalog migration's backfill, so re-seeding an existing database
    // finds the sheet it already has. Never overwritten once created.
    const catalogProductId = `cat_${id}`;
    const reference = `42M-${createHash("md5").update(id).digest("hex").slice(0, 8).toUpperCase()}`;
    await prisma.catalogProduct.upsert({
      where: { id: catalogProductId },
      update: {},
      create: {
        id: catalogProductId,
        reference,
        name: product.name,
        categorySlug: product.aisle,
        packagingLabel: product.packagingLabel,
        imageUrl: product.image ?? null,
        origin: product.origin ?? null,
        stockUnit: product.stockUnit ?? "pièces",
        searchText: catalogSearchTextOf({ name: product.name, reference }),
        createdByShopId: shop.id,
      },
    });
    const data = {
      catalogProductId,
      categoryId,
      name: product.name,
      packagingLabel: product.packagingLabel,
      price: product.price,
      compareAtPrice: product.compareAtPrice ?? null,
      imageUrl: product.image ?? null,
      tag: product.tag ?? null,
      origin: product.origin ?? null,
      lowStockThreshold: product.lowStockThreshold ?? 5,
      stockUnit: product.stockUnit ?? "pièces",
    };
    // Stock, dates and promo windows are only set on creation: re-seeding
    // must not reset what the merchant has since changed in the back-office.
    await prisma.product.upsert({
      where: { id },
      update: data,
      create: {
        id,
        shopId: shop.id,
        slug: product.slug,
        ...data,
        stockQuantity: product.stockQuantity,
        expiresAt: product.expiresInDays != null ? daysFromNow(product.expiresInDays) : null,
        promoStartsAt: product.compareAtPrice ? daysFromNow(-2) : null,
        promoEndsAt: product.compareAtPrice ? daysFromNow(12) : null,
        createdAt: daysFromNow(-product.createdDaysAgo),
      },
    });
    productIds.set(product.slug, id);
  }

  // ── A second, PENDING shop for the same owner (multi-shop switching) ─────
  const pendingShop = await prisma.shop.upsert({
    where: { slug: "saveurs-dafrique" },
    update: {},
    create: {
      id: createId(),
      slug: "saveurs-dafrique",
      name: "Saveurs d'Afrique",
      status: "PENDING",
      description: "Poissons fumés, saka-saka & riz jasmin",
      imageUrl: "/shops/saveurs-dafrique.jpg",
      street: "14 rue du Général Leclerc",
      postalCode: "42000",
      city: "Saint-Étienne",
    },
  });
  await upsertMember(pendingShop.id, merchant.id, "OWNER");
  await upsertAisles(pendingShop.id);
  await prisma.merchantApplication.upsert({
    where: { shopId: pendingShop.id },
    update: {},
    create: {
      id: createId(),
      shopId: pendingShop.id,
      managerName: "Amadou Diop",
      email: "merchant@42markets.dev",
      phone: "06 12 34 56 78",
      siret: "89412345600012",
      specialties: ["afrique-ouest", "afrique-centrale"],
      services: ["point-relais-colis"],
      estimatedReferenceCount: 300,
      plan: "decouverte",
      kbisFileName: "kbis-saveurs-dafrique.pdf",
    },
  });

  // ── Jane's orders at LoirIvoire: one per lifecycle state ─────────────────
  const line = (slug: string, quantity: number) => {
    const product = LOIRIVOIRE_PRODUCTS.find((entry) => entry.slug === slug);
    if (!product) throw new Error(`Unknown product ${slug}`);
    return {
      productId: productIds.get(slug) ?? null,
      name: product.name,
      packagingLabel: product.packagingLabel,
      quantity,
      unitPrice: product.price,
      image: { src: product.image, alt: product.name },
    };
  };
  const orders = [
    {
      id: "ord_demo_preparing",
      reference: "CMD-LV0001",
      status: "PREPARING" as const,
      pickupStartAt: hoursFromNow(2),
      pickupEndAt: hoursFromNow(3),
      createdAt: hoursFromNow(-1),
      note: "Merci de choisir des plantains bien verts.",
      items: [line("bananes-plantain-vertes", 2), line("piment-scotch-bonnet", 1), line("attieke-frais-abidjan", 3)],
    },
    {
      id: "ord_demo_ready",
      reference: "CMD-LV0002",
      status: "READY" as const,
      pickupStartAt: hoursFromNow(-1),
      pickupEndAt: hoursFromNow(1),
      createdAt: hoursFromNow(-4),
      items: [line("grenailles-de-la-loire", 2), line("piment-scotch-bonnet", 2), line("bissap-maison-menthe", 1)].map((item) => ({ ...item, isPacked: true })),
    },
    {
      id: "ord_demo_completed",
      reference: "CMD-LV0003",
      status: "COMPLETED" as const,
      pickupStartAt: daysFromNow(-3),
      pickupEndAt: daysFromNow(-3),
      createdAt: daysFromNow(-3),
      isPaid: true,
      items: [line("piment-scotch-bonnet", 1), line("grenailles-de-la-loire", 1), line("huile-de-palme-pure", 1)].map((item) => ({ ...item, isPacked: true })),
    },
    {
      id: "ord_demo_refused",
      reference: "CMD-LV0004",
      status: "CANCELLED" as const,
      refusalReason: "RUPTURE_STOCK" as const,
      pickupStartAt: daysFromNow(-10),
      pickupEndAt: daysFromNow(-10),
      createdAt: daysFromNow(-10),
      items: [{ ...line("gari-blanc-extra-fin", 2), isAvailable: false }],
    },
  ];
  for (const order of orders) {
    const { items, ...fields } = order;
    await prisma.order.upsert({
      where: { id: order.id },
      update: {},
      create: {
        ...fields,
        userId: customer.id,
        shopId: shop.id,
        storeName: shop.name,
        isExpress: false,
        vatRatePercent: 5.5,
        paymentMethod: "ONSITE",
        // Demo-only, deterministic pickup codes (real orders get random ones).
        qrToken: `demo-qr-${order.reference}`,
        pin: order.reference.slice(-4).padStart(6, "1"),
        preparerFirstName: order.status === "PREPARING" ? null : staff.firstName,
        preparationStartedAt: order.status === "PREPARING" ? null : order.createdAt,
        items: { create: items.map((item) => ({ id: createId(), ...item })) },
      },
    });
  }

  // ── Jane's favorites, cart and a real order notification ─────────────────
  const favorites: Array<{ kind: "PRODUCT" | "STORE"; itemId: string }> = [
    { kind: "STORE", itemId: shop.slug },
    { kind: "PRODUCT", itemId: "prd_attieke-frais-abidjan" },
    { kind: "PRODUCT", itemId: "prd_igname-pona-blanche" },
    { kind: "PRODUCT", itemId: "prd_bissap-maison-menthe" },
  ];
  for (const favorite of favorites) {
    await prisma.favorite.upsert({
      where: { userId_kind_itemId: { userId: customer.id, ...favorite } },
      update: {},
      create: { id: createId(), userId: customer.id, ...favorite },
    });
  }

  const cartProduct = LOIRIVOIRE_PRODUCTS.find((entry) => entry.slug === "igname-pona-blanche");
  await prisma.cart.upsert({
    where: { userId: customer.id },
    // Never overwrite a cart Jane has since changed.
    update: {},
    create: {
      id: createId(),
      userId: customer.id,
      storeSlug: shop.slug,
      storeName: shop.name,
      lines: [
        {
          id: "prd_igname-pona-blanche",
          productId: "prd_igname-pona-blanche",
          name: cartProduct?.name ?? "Igname Pona Blanche Fraîche",
          packagingLabel: cartProduct?.packagingLabel ?? "1 kg",
          quantity: 1,
          unitPrice: cartProduct?.price ?? 3.2,
          image: { src: cartProduct?.image, alt: cartProduct?.name ?? "Igname" },
        },
      ],
    },
  });

  await prisma.notification.upsert({
    where: { id: "ntf_demo_ready" },
    update: {},
    create: {
      id: "ntf_demo_ready",
      userId: customer.id,
      type: "pickup-reminder",
      payload: {
        title: "Votre commande CMD-LV0002 est prête",
        description: "LoirIvoire a préparé votre commande. Présentez votre QR code au comptoir.",
        storeName: shop.name,
        orderReference: "CMD-LV0002",
        href: "/main/commandes/ord_demo_ready",
      },
    },
  });

  // ── Editorial recipes (also runnable alone: prisma/seed-recipes-run.ts) ──
  await upsertSeedRecipes(prisma);

  console.log("Seed complete:", {
    accounts: [admin.email, customer.email, merchant.email, staff.email],
    shops: [shop.slug, `${pendingShop.slug} (pending)`],
    products: productIds.size,
    orders: orders.length,
    recipes: SEED_RECIPES.length,
  });
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
