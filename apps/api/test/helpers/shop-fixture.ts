import { createId } from "@paralleldrive/cuid2";

import { parisDate, parisInstant } from "../../src/common/paris-time.js";
import type { PrismaService } from "../../src/prisma/prisma.service.js";

/** Every test shop opens 08:00–20:00, every day. */
export const TEST_OPENING_HOURS = Object.fromEntries(["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((day) => [day, { open: "08:00", close: "20:00" }]));

/** A pickup window the API accepts whatever time the suite runs: tomorrow (Paris) 10:00–11:00. */
export function validPickupSlot(now = new Date()): { kind: "window"; startIso: string; endIso: string } {
  const tomorrow = parisDate(new Date(now.getTime() + 24 * 3_600_000)).dateIso;
  return { kind: "window", startIso: parisInstant(tomorrow, "10:00").toISOString(), endIso: parisInstant(tomorrow, "11:00").toISOString() };
}

export interface FixtureProduct {
  id: string;
  slug: string;
  price: number;
  stockQuantity: number;
}

/**
 * An ACTIVE shop with one aisle ("fruits") and the given products, owned by
 * the given members — each e2e suite builds its own instead of depending on
 * the demo seed. Remove it with `deleteTestShop`.
 */
export async function createTestShop(
  prisma: PrismaService,
  input: {
    slug: string;
    status?: "ACTIVE" | "PENDING" | "SUSPENDED";
    /** Online for customers (`openedAt` set). Default: true for an ACTIVE shop. */
    opened?: boolean;
    members?: Array<{ userId: string; role: "OWNER" | "MANAGER" | "MEMBER" }>;
    products?: Array<{ slug: string; price: number; stockQuantity: number; lowStockThreshold?: number; compareAtPrice?: number }>;
  }
): Promise<{ shopId: string; products: FixtureProduct[] }> {
  const shopId = createId();
  const categoryId = createId();
  await prisma.client.shop.create({
    data: {
      id: shopId,
      slug: input.slug,
      name: `Shop ${input.slug}`,
      status: input.status ?? "ACTIVE",
      openedAt: (input.opened ?? (input.status ?? "ACTIVE") === "ACTIVE") ? new Date() : null,
      city: "Saint-Étienne",
      openingHours: TEST_OPENING_HOURS,
      categories: { create: [{ id: categoryId, slug: "fruits", label: "Fruits" }] },
      members: { create: (input.members ?? []).map((member) => ({ id: createId(), ...member })) },
    },
  });
  await prisma.client.$executeRaw`UPDATE shops SET location = ST_SetSRID(ST_MakePoint(4.3872, 45.4397), 4326) WHERE id = ${shopId}`;

  const products: FixtureProduct[] = [];
  for (const product of input.products ?? []) {
    const id = createId();
    await prisma.client.product.create({
      data: {
        id,
        shopId,
        categoryId,
        slug: product.slug,
        name: `Produit ${product.slug}`,
        packagingLabel: "la pièce",
        price: product.price,
        compareAtPrice: product.compareAtPrice ?? null,
        stockQuantity: product.stockQuantity,
        lowStockThreshold: product.lowStockThreshold ?? 5,
      },
    });
    products.push({ id, slug: product.slug, price: product.price, stockQuantity: product.stockQuantity });
  }
  return { shopId, products };
}

/** Orders and home blocks reference shops with RESTRICT (history is never silently lost), so they go first. */
export async function deleteTestShop(prisma: PrismaService, slug: string): Promise<void> {
  await prisma.client.order.deleteMany({ where: { shop: { slug } } });
  await prisma.client.homePromo.deleteMany({ where: { OR: [{ shop: { slug } }, { product: { shop: { slug } } }] } });
  // Global sheets the shop created outlive it (SetNull) — a test's own go too, once no other shop lists them.
  const sheets = await prisma.client.catalogProduct.findMany({ where: { createdByShop: { slug } }, select: { id: true } });
  await prisma.client.shop.deleteMany({ where: { slug } });
  await prisma.client.catalogProduct.deleteMany({ where: { id: { in: sheets.map((sheet) => sheet.id) }, listings: { none: {} } } });
}

/** Memberships reference users with RESTRICT — drop them before the users. */
export async function deleteTestUsers(prisma: PrismaService, emails: string[]): Promise<void> {
  await prisma.client.order.deleteMany({ where: { user: { email: { in: emails } } } });
  await prisma.client.shopMember.deleteMany({ where: { user: { email: { in: emails } } } });
  await prisma.client.user.deleteMany({ where: { email: { in: emails } } });
}
