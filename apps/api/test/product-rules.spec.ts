import { getStockStatus, isNewProduct, isPromoRunning, isShortDated, toTagDto } from "../src/catalog/product-rules.js";

const NOW = new Date("2026-12-02T12:00:00Z");
const days = (count: number) => new Date(NOW.getTime() + count * 24 * 60 * 60 * 1000);

describe("product rules", () => {
  it("runs a promo only with a higher crossed-out price inside its window", () => {
    expect(isPromoRunning({ price: 3, compareAtPrice: 4, promoStartsAt: null, promoEndsAt: null }, NOW)).toBe(true);
    expect(isPromoRunning({ price: 3, compareAtPrice: 3, promoStartsAt: null, promoEndsAt: null }, NOW)).toBe(false);
    expect(isPromoRunning({ price: 3, compareAtPrice: null, promoStartsAt: null, promoEndsAt: null }, NOW)).toBe(false);
    expect(isPromoRunning({ price: 3, compareAtPrice: 4, promoStartsAt: days(1), promoEndsAt: null }, NOW)).toBe(false);
    expect(isPromoRunning({ price: 3, compareAtPrice: 4, promoStartsAt: days(-5), promoEndsAt: days(-1) }, NOW)).toBe(false);
  });

  it("flags short-dated and new products", () => {
    expect(isShortDated({ expiresAt: days(2) }, NOW)).toBe(true);
    expect(isShortDated({ expiresAt: days(10) }, NOW)).toBe(false);
    expect(isShortDated({ expiresAt: null }, NOW)).toBe(false);
    expect(isNewProduct({ createdAt: days(-3) }, NOW)).toBe(true);
    expect(isNewProduct({ createdAt: days(-30) }, NOW)).toBe(false);
  });

  it("derives the stock status", () => {
    expect(getStockStatus({ stockQuantity: 10, lowStockThreshold: 5, isActive: true })).toBe("active");
    expect(getStockStatus({ stockQuantity: 5, lowStockThreshold: 5, isActive: true })).toBe("low-stock");
    expect(getStockStatus({ stockQuantity: 0, lowStockThreshold: 5, isActive: true })).toBe("out-of-stock");
    expect(getStockStatus({ stockQuantity: 10, lowStockThreshold: 5, isActive: false })).toBe("out-of-stock");
  });

  it("maps Prisma tags to the web vocabulary", () => {
    expect(toTagDto("MUR_A_POINT")).toBe("mur-a-point");
    expect(toTagDto(null)).toBeNull();
  });
});
