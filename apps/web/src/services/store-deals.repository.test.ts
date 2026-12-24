import type { ProductDto, ShopSummaryDto } from "@42markets/contracts";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { listSummaries, promotionsByShop, listShopProducts } = vi.hoisted(() => ({
  listSummaries: vi.fn(),
  promotionsByShop: vi.fn(),
  listShopProducts: vi.fn(),
}));

vi.mock("@/src/services/shops.api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/src/services/shops.api")>();
  return { ...actual, shopsApi: { ...actual.shopsApi, listSummaries }, productsApi: { ...actual.productsApi, promotionsByShop, listShopProducts } };
});

import { DEALS_RAIL_PER_SHOP, storeDealsRepository } from "./store-deals.repository";

function shop(slug: string): ShopSummaryDto {
  return { slug, name: slug, city: "Saint-Étienne", pickupMinutes: 15, description: "" } as ShopSummaryDto;
}

function promo(id: string, storeSlug: string): ProductDto {
  return {
    id,
    slug: id,
    name: id,
    description: "",
    packagingLabel: "1 kg",
    price: 3,
    compareAtPrice: 4,
    promoEndsAtIso: null,
    isShortDated: false,
    imageUrl: null,
    galleryImageUrls: [],
    tag: null,
    origin: null,
    aisleSlug: "fruits",
    aisleLabel: "Fruits",
    isOutOfStock: false,
    isLowStock: false,
    stockQuantity: 10,
    isNew: false,
    storeSlug,
    storeName: storeSlug,
  };
}

describe("storeDealsRepository.getStoreDeals", () => {
  beforeEach(() => vi.clearAllMocks());

  it("loads every shop's deals with ONE promotions request, whatever the number of shops", async () => {
    listSummaries.mockResolvedValue([shop("a"), shop("b"), shop("c")]);
    promotionsByShop.mockResolvedValue([
      { shopSlug: "a", totalCount: 2, maxDiscountPercent: 25, products: [promo("a1", "a"), promo("a2", "a")] },
      { shopSlug: "c", totalCount: 1, maxDiscountPercent: 25, products: [promo("c1", "c")] },
    ]);

    const deals = await storeDealsRepository.getStoreDeals();

    expect(promotionsByShop).toHaveBeenCalledTimes(1);
    expect(promotionsByShop).toHaveBeenCalledWith(DEALS_RAIL_PER_SHOP);
    expect(listShopProducts).not.toHaveBeenCalled();
    expect(deals.map((deal) => [deal.slug, deal.promoCount, deal.maxDiscountPercent])).toEqual([
      ["a", 2, 25],
      ["c", 1, 25],
    ]);
  });

  it("counts the shop's real totals, not the rail's sample (perShop)", async () => {
    listSummaries.mockResolvedValue([shop("a")]);
    // 40 running promos, best -60% on a product outside the 24 loaded ones.
    promotionsByShop.mockResolvedValue([{ shopSlug: "a", totalCount: 40, maxDiscountPercent: 60, products: [promo("a1", "a")] }]);

    const [deal] = await storeDealsRepository.getStoreDeals();

    expect(deal.products).toHaveLength(1);
    expect(deal.promoCount).toBe(40);
    expect(deal.maxDiscountPercent).toBe(60);
  });
});
