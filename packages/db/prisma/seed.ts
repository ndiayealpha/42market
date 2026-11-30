import { createId } from "@paralleldrive/cuid2";

import { prisma } from "../src/client.js";

/** Real Saint-Étienne coordinates (apps/web's own mock stores are all local to it — see src/data/stores.mock.ts). */
const SAINT_ETIENNE = { lat: 45.4397, lng: 4.3872 };

async function main() {
  const admin = await prisma.user.upsert({
    where: { email: "admin@42markets.dev" },
    update: {},
    create: { id: createId(), email: "admin@42markets.dev", role: "ADMIN" },
  });

  const customer = await prisma.user.upsert({
    where: { email: "customer@42markets.dev" },
    update: {},
    create: { id: createId(), email: "customer@42markets.dev", role: "CUSTOMER" },
  });

  const merchant = await prisma.user.upsert({
    where: { email: "merchant@42markets.dev" },
    update: {},
    create: { id: createId(), email: "merchant@42markets.dev", role: "MERCHANT" },
  });

  const shop = await prisma.shop.upsert({
    where: { slug: "loirivoire" },
    update: {},
    create: { id: createId(), ownerId: merchant.id, name: "LoirIvoire", slug: "loirivoire" },
  });

  // `location` is Unsupported("geography(...)") — invisible to, and unwritable
  // through, the generated Client; set via raw SQL instead. Idempotent: always
  // overwrites the same row rather than appending anything.
  await prisma.$executeRaw`
    UPDATE shops SET location = ST_SetSRID(ST_MakePoint(${SAINT_ETIENNE.lng}, ${SAINT_ETIENNE.lat}), 4326)
    WHERE id = ${shop.id}
  `;

  console.log("Seed complete:", {
    admin: admin.email,
    customer: customer.email,
    merchant: merchant.email,
    shop: shop.slug,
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
