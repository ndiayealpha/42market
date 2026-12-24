// Local-only demo data: 12 shops "demo-*", 36 products, completed orders.
// Every id/slug starts with "demo" so tmp-demo-clean.ts removes it all.
import { STANDARD_AISLES } from "@42markets/contracts";

import { prisma } from "../src/client.js";

const now = Date.now();
const day = 86_400_000;
const HOURS = Object.fromEntries(["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((d) => [d, { open: "08:00", close: "21:00" }]));
const MORNING = Object.fromEntries(["mon", "tue", "wed", "thu", "fri", "sat"].map((d) => [d, { open: "07:00", close: "09:00" }]));

const SHOP_IMAGES = ["/souk-des-saveurs.jpg", "/terroir-mali-market.jpg", "/terroir-senegal-market.jpg", "/promo-banner-market.jpg", "/store-header-tomatoes.jpg", "/shops/saveurs-dafrique.jpg", null];
const PRODUCT_IMAGES = ["brocoli-frais", "poivrons-rouges", "poivrons-tricolores", "courgettes", "courge-butternut", "choux-de-bruxelles"].map((n) => `/products/${n}.jpg`);
const SERVICES = ["transfert-argent", "point-relais-colis", "envoi-colis", "boucherie-halal", "cosmetiques"];

const SHOPS: Array<[string, string, string]> = [
  ["Bazar Oriental", "Épicerie orientale, thés et épices", "Maroc"],
  ["Chez Mama Awa", "Produits frais et surgelés d'Afrique de l'Ouest", "Sénégal"],
  ["Les Délices de Kinshasa", "Fruits tropicaux et épicerie congolaise", "RD Congo"],
  ["Asia Store Jacquard", "Épicerie asiatique, riz et sauces", "Vietnam"],
  ["Marché Tropical", "Fruits tropicaux et épicerie antillaise", "Antilles"],
  ["Épices du Sahel", "Épices, céréales et farines du Sahel", "Mali"],
  ["Comptoir Antillais", "Rhums arrangés, épices et tubercules", "Haïti"],
  ["Dakar Market", "Poissons fumés, riz brisé et bissap", "Sénégal"],
  ["Istanbul Gourmet", "Fruits secs, loukoums et pâtisseries", "Turquie"],
  ["Lusofonia", "Produits portugais et brésiliens", "Portugal"],
  ["Cèdre du Liban", "Mezzés, pain libanais et épices", "Liban"],
  ["Abidjan Corner", "Attiéké, alloco et spécialités ivoiriennes", "Côte d'Ivoire"],
];
const PRODUCTS: Array<[string, string, string, number]> = [
  ["Attiéké frais", "feculents", "le sachet 500g", 2.5],
  ["Bananes plantain", "fruits", "le kilo", 3.2],
  ["Gombo frais", "legumes", "la barquette 300g", 2.9],
  ["Piment Scotch Bonnet", "epices", "le filet 100g", 1.8],
  ["Riz parfumé brisé", "feculents", "le sac 5kg", 9.9],
  ["Huile de palme rouge", "epicerie-fine", "la bouteille 1L", 6.3],
  ["Igname pona", "feculents", "le kilo", 4.5],
  ["Bissap séché", "boissons", "le sachet 200g", 3.4],
  ["Feuilles de manioc", "legumes", "le sachet 500g", 4.1],
  ["Mangues Kent", "fruits", "la pièce", 1.9],
  ["Ras el hanout", "epices", "le pot 80g", 3.6],
  ["Patate douce", "legumes", "le kilo", 2.7],
];

const customer = await prisma.user.findUniqueOrThrow({ where: { email: "customer@42markets.dev" }, select: { id: true } });
let productIndex = 0;
let orderIndex = 0;

for (const [i, [name, description, origin]] of SHOPS.entries()) {
  const id = `demo-shop-${i + 1}`;
  const slug = `demo-${name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}`;
  await prisma.shop.create({
    data: {
      id,
      slug,
      name,
      description,
      status: "ACTIVE",
      openedAt: new Date(),
      imageUrl: SHOP_IMAGES[i % SHOP_IMAGES.length],
      rating: Math.round((4 + (i % 9) / 10) * 10) / 10,
      reviewCount: 8 + i * 7,
      pickupMinutes: [10, 15, 20, 30][i % 4],
      street: `${10 + i} rue de la République`,
      postalCode: "42000",
      city: "Saint-Étienne",
      neighborhood: ["Bellevue", "Carnot", "Jacquard", "Centre"][i % 4],
      // 1 shop in 4 is closed right now, to exercise the "Ouvertes" filter.
      openingHours: i % 4 === 3 ? MORNING : HOURS,
      services: [SERVICES[i % SERVICES.length], ...(i % 3 === 0 ? [SERVICES[(i + 2) % SERVICES.length]] : [])],
      ...(i % 3 === 1 ? { promoLabel: "-20% sur les épices", promoIcon: "🎫", promoTone: "DANGER" as const } : {}),
    },
  });
  await prisma.$executeRaw`UPDATE shops SET location = ST_SetSRID(ST_MakePoint(${4.389 + ((i % 4) - 1.5) * 0.008}, ${45.43 + (Math.floor(i / 4) - 1) * 0.006}), 4326) WHERE id = ${id}`;

  const aisles = new Map<string, string>();
  for (const [position, aisle] of STANDARD_AISLES.entries()) {
    const aisleId = `demo-aisle-${i + 1}-${aisle.slug}`;
    await prisma.shopCategory.create({
      data: { id: aisleId, shopId: id, slug: aisle.slug, label: aisle.label, hint: aisle.hint, variant: aisle.variant ?? "DEFAULT", promoSectionTitle: aisle.promoSectionTitle ?? null, position },
    });
    aisles.set(aisle.slug, aisleId);
  }

  // 3 products per shop → 36.
  for (let k = 0; k < 3; k++) {
    const [pName, aisle, packaging, price] = PRODUCTS[productIndex % PRODUCTS.length];
    const pid = `demo-prd-${productIndex + 1}`;
    const promo = productIndex % 3 === 0;
    await prisma.product.create({
      data: {
        id: pid,
        shopId: id,
        categoryId: aisles.get(aisle) ?? [...aisles.values()][0],
        slug: `demo-${productIndex + 1}`,
        name: pName,
        packagingLabel: packaging,
        price,
        compareAtPrice: promo ? Math.round(price * 1.3 * 100) / 100 : null,
        promoStartsAt: promo ? new Date(now - 2 * day) : null,
        promoEndsAt: promo ? new Date(now + 12 * day) : null,
        imageUrl: PRODUCT_IMAGES[productIndex % PRODUCT_IMAGES.length],
        origin,
        stockQuantity: productIndex % 11 === 5 ? 0 : 20,
        createdAt: new Date(now - (productIndex % 4 === 0 ? 3 : 40) * day),
      },
    });
    // The first product of each shop + some others get sold → "Les plus commandés".
    const sales = k === 0 ? 1 + (i % 4) : productIndex % 5 === 0 ? 1 : 0;
    for (let s = 0; s < sales; s++) {
      orderIndex++;
      const oid = `demo-order-${orderIndex}`;
      await prisma.order.create({
        data: {
          id: oid,
          userId: customer.id,
          reference: `DEMO-${String(orderIndex).padStart(4, "0")}`,
          shopId: id,
          storeName: name,
          status: "COMPLETED",
          isExpress: false,
          pickupStartAt: new Date(now - (s + 2) * day),
          pickupEndAt: new Date(now - (s + 2) * day + 3_600_000),
          vatRatePercent: 5.5,
          paymentMethod: "ONSITE",
          isPaid: true,
          qrToken: `demo-qr-${orderIndex}`,
          pin: "0000",
          acceptedAt: new Date(now - (s + 2) * day),
          items: { create: { id: `demo-item-${orderIndex}`, productId: pid, name: pName, packagingLabel: packaging, quantity: 1, unitPrice: price } },
        },
      });
    }
    productIndex++;
  }
}
console.log(`créé : ${SHOPS.length} épiceries, ${productIndex} produits, ${orderIndex} commandes`);
await prisma.$disconnect();
