import {
  displayablePromoSql,
  displayablePromoWhere,
  effectivePrice,
  getStockStatus,
  isNewProduct,
  isPromoDisplayable,
  isPromoRunning,
  isShortDated,
  runningPromoWhere,
  toTagDto,
} from "../src/catalog/product-rules.js";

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

  it("includes the promotion's start and excludes its end", () => {
    const promo = { price: 3, compareAtPrice: 4 };
    expect(isPromoRunning({ ...promo, promoStartsAt: NOW, promoEndsAt: null }, NOW)).toBe(true);
    expect(isPromoRunning({ ...promo, promoStartsAt: null, promoEndsAt: NOW }, NOW)).toBe(false);
    expect(isPromoRunning({ ...promo, promoStartsAt: null, promoEndsAt: new Date(NOW.getTime() + 1) }, NOW)).toBe(true);
    // The price follows the same bounds: the regular one applies again from the very end instant.
    expect(effectivePrice({ ...promo, promoStartsAt: null, promoEndsAt: NOW }, NOW)).toBe(4);
    expect(effectivePrice({ ...promo, promoStartsAt: NOW, promoEndsAt: null }, NOW)).toBe(3);
  });

  it("displays a promotion only while it runs AND is in stock", () => {
    const running = { price: 3, compareAtPrice: 4, promoStartsAt: days(-1), promoEndsAt: days(1) };
    expect(isPromoDisplayable({ ...running, stockQuantity: 1 }, NOW)).toBe(true);
    expect(isPromoDisplayable({ ...running, stockQuantity: 0 }, NOW)).toBe(false);
    expect(isPromoDisplayable({ ...running, stockQuantity: -2 }, NOW)).toBe(false);
    // Out of window: not displayable whatever the stock.
    expect(isPromoDisplayable({ ...running, promoEndsAt: NOW, stockQuantity: 5 }, NOW)).toBe(false);
    // Running doesn't depend on stock (the price shown to a customer doesn't either).
    expect(isPromoRunning(running, NOW)).toBe(true);
  });

  it("writes the same bounds and the stock condition in the Prisma filters and the SQL fragment", () => {
    const fields = { price: "price" } as never;
    const window = [{ OR: [{ promoStartsAt: null }, { promoStartsAt: { lte: NOW } }] }, { OR: [{ promoEndsAt: null }, { promoEndsAt: { gt: NOW } }] }];
    expect(runningPromoWhere(fields, NOW)).toEqual({ compareAtPrice: { not: null, gt: "price" }, AND: window });
    expect(runningPromoWhere(fields, NOW)).not.toHaveProperty("stockQuantity");
    expect(displayablePromoWhere(fields, NOW)).toEqual({ stockQuantity: { gt: 0 }, compareAtPrice: { not: null, gt: "price" }, AND: window });

    const sql = displayablePromoSql(NOW);
    expect(sql.sql).toContain("p.stock_quantity > 0");
    expect(sql.sql).toContain("p.promo_starts_at <= ?");
    expect(sql.sql).toContain("p.promo_ends_at > ?");
    expect(sql.values).toEqual([NOW, NOW]);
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
