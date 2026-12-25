import type { NewArrivalCategory, NewArrivalProduct, NewArrivalSection } from "@/src/domain/new-arrival";
import { type ProductDto, productsApi, type ShopSummaryDto, shopsApi } from "@/src/services/shops.api";
import { parisClock } from "@/src/lib/paris-time";

export interface NewArrivalsRepository {
  getSections(): Promise<NewArrivalSection[]>;
  getCategories(): Promise<NewArrivalCategory[]>;
}

/** "19h30" today, "" when the shop is closed today (Paris calendar day). */
function closesAtToday(shop: ShopSummaryDto, now: Date): string {
  const today = shop.openingHours[parisClock(now).weekday];
  return today ? today.close.replace(":", "h") : "";
}

export function toNewArrival(dto: ProductDto): NewArrivalProduct {
  return {
    id: dto.id,
    storeSlug: dto.storeSlug,
    productSlug: dto.slug,
    name: dto.name,
    image: dto.imageUrl ? { src: dto.imageUrl, alt: dto.name } : { src: "/logo-mark.svg", alt: dto.name, fit: "contain" },
    price: dto.price,
    compareAtPrice: dto.compareAtPrice ?? undefined,
    unit: `/ ${dto.packagingLabel}`,
    origin: dto.origin ?? "",
    detail: dto.description || dto.aisleLabel,
    badge: dto.isLowStock ? { label: `Stock limité · ${dto.stockQuantity}`, tone: "danger" } : undefined,
    status: dto.isOutOfStock ? { label: "Épuisé", tone: "danger" } : { label: "En stock", tone: "success" },
    stockQuantity: dto.stockQuantity,
    categorySlug: dto.aisleSlug,
  };
}

async function loadNewProducts(): Promise<ProductDto[]> {
  return productsApi.search({ filter: "new", limit: 100 });
}

/** Products added to a shop's catalog in the last 14 days (the API's "new" rule), grouped by shop. */
export const newArrivalsRepository: NewArrivalsRepository = {
  async getSections() {
    const now = new Date();
    const [products, shops] = await Promise.all([loadNewProducts(), shopsApi.listSummaries()]);
    return shops.flatMap((shop) => {
      const own = products.filter((product) => product.storeSlug === shop.slug);
      if (own.length === 0) return [];
      return [
        {
          stores: [{ slug: shop.slug, name: shop.name }],
          address: shop.neighborhood ? `${shop.city} (${shop.neighborhood})` : shop.city,
          pickupLabel: `Retrait en ${shop.pickupMinutes} min`,
          closesAt: closesAtToday(shop, now),
          tagline: shop.description,
          products: own.map(toNewArrival),
        },
      ];
    });
  },

  async getCategories() {
    const products = await loadNewProducts();
    const seen = new Map<string, string>();
    for (const product of products) seen.set(product.aisleSlug, product.aisleLabel);
    return [...seen.entries()].map(([slug, label]) => ({ slug, label }));
  },
};
