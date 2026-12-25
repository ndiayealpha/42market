import { exceedsMaxPromoDiscount, PROMO_DISCOUNT_MESSAGE, PROMO_WINDOW_MESSAGE, updateMerchantStockItemSchema } from "@42markets/contracts";

import { assertValidPromo, type PromoValues } from "../src/merchant/promo-validation.js";
import { MerchantStockService } from "../src/merchant/merchant-stock.service.js";
import type { ShopAccess } from "../src/merchant/shop-access.js";
import type { PrismaService } from "../src/prisma/prisma.service.js";
import type { PushService } from "../src/push/push.service.js";

const START = new Date("2026-12-10T08:00:00Z");
const END = new Date("2026-12-12T08:00:00Z");
const base: PromoValues = { price: 3, compareAtPrice: 4, promoStartsAt: START, promoEndsAt: END };
const touched = { pricing: true, window: true };

function failure(promo: PromoValues, flags = touched): { code: string; message: string } | null {
  try {
    assertValidPromo(promo, flags);
    return null;
  } catch (error) {
    const response = (error as { getResponse: () => { code: string; message: string } }).getResponse();
    return { code: response.code, message: response.message };
  }
}

describe("assertValidPromo", () => {
  it("accepts a coherent promotion", () => {
    expect(failure(base)).toBeNull();
    expect(failure({ ...base, promoStartsAt: null, promoEndsAt: null })).toBeNull();
    expect(failure({ ...base, compareAtPrice: null })).toBeNull();
  });

  it("refuses an end that is not after the start (equal included), with a French message", () => {
    expect(failure({ ...base, promoEndsAt: START })).toEqual({ code: "INVALID_PROMO_WINDOW", message: PROMO_WINDOW_MESSAGE });
    expect(failure({ ...base, promoEndsAt: new Date(START.getTime() - 1) })?.code).toBe("INVALID_PROMO_WINDOW");
    expect(PROMO_WINDOW_MESSAGE).toMatch(/postérieure/);
    // One bound alone is never inconsistent.
    expect(failure({ ...base, promoStartsAt: null })).toBeNull();
    expect(failure({ ...base, promoEndsAt: null })).toBeNull();
  });

  it("refuses a discount deeper than 90 % but allows exactly 90 %", () => {
    expect(failure({ ...base, price: 0.1, compareAtPrice: 1 })).toBeNull();
    expect(failure({ ...base, price: 0.09, compareAtPrice: 1 })).toEqual({ code: "INVALID_PROMO_DISCOUNT", message: PROMO_DISCOUNT_MESSAGE });
    expect(exceedsMaxPromoDiscount(10, 100)).toBe(false);
    expect(exceedsMaxPromoDiscount(9, 100)).toBe(true);
    // "90 % off" computed then rounded to the cent (3,33 € → 0,33 €) is still accepted.
    expect(exceedsMaxPromoDiscount(33, 333)).toBe(false);
    expect(exceedsMaxPromoDiscount(32, 333)).toBe(true);
  });

  it("keeps the crossed-out price above the price", () => {
    expect(failure({ ...base, compareAtPrice: 3 })?.code).toBe("INVALID_PROMO_PRICE");
    expect(failure({ ...base, compareAtPrice: 2 }, { pricing: false, window: false })?.code).toBe("INVALID_PROMO_PRICE");
  });

  it("leaves an older promotion alone when the edit touches neither prices nor dates", () => {
    const old = { ...base, price: 0.05, compareAtPrice: 1, promoEndsAt: START };
    expect(failure(old, { pricing: false, window: false })).toBeNull();
    expect(failure(old, { pricing: true, window: false })?.code).toBe("INVALID_PROMO_DISCOUNT");
    expect(failure(old, { pricing: false, window: true })?.code).toBe("INVALID_PROMO_WINDOW");
  });
});

describe("updateMerchantStockItemSchema promotion rules", () => {
  const messages = (patch: unknown) => {
    const result = updateMerchantStockItemSchema.safeParse(patch);
    return result.success ? [] : result.error.issues.map((issue) => issue.message);
  };

  it("refuses an end that is not after the start", () => {
    expect(messages({ promoStartsAtIso: "2026-12-10T08:00:00Z", promoEndsAtIso: "2026-12-10T08:00:00Z" })).toEqual([PROMO_WINDOW_MESSAGE]);
    expect(messages({ promoStartsAtIso: "2026-12-10T08:00:00Z", promoEndsAtIso: "2026-12-11T08:00:00Z" })).toEqual([]);
    expect(messages({ promoEndsAtIso: "2026-12-11T08:00:00Z" })).toEqual([]);
  });

  it("refuses a discount over 90 % when both prices are sent", () => {
    expect(messages({ price: 0.5, compareAtPrice: 10 })).toEqual([PROMO_DISCOUNT_MESSAGE]);
    expect(messages({ priceCents: 100, compareAtPrice: 10 })).toEqual([]);
    expect(messages({ compareAtPrice: 10 })).toEqual([]);
  });
});

describe("MerchantStockService.update promotion rules", () => {
  const access = { shopId: "shop-1" } as ShopAccess;
  const stored = { id: "p1", shopId: "shop-1", catalogProductId: null, price: 3, compareAtPrice: 4, promoStartsAt: START, promoEndsAt: END };

  /** Throws before any write when the promotion is refused: `updateMany` must stay untouched. */
  function service() {
    const writes: unknown[] = [];
    const client = { product: { findFirst: async () => stored, updateMany: async (args: unknown) => writes.push(args) } };
    return { service: new MerchantStockService({ client } as unknown as PrismaService, {} as PushService), writes };
  }

  it("rejects, as a 400, an end moved before the stored start", async () => {
    const { service: stock, writes } = service();
    await expect(stock.update(access, "p1", { promoEndsAtIso: "2026-12-09T08:00:00Z" })).rejects.toMatchObject({ status: 400 });
    expect(writes).toHaveLength(0);
  });

  it("rejects a price drop past 90 % against the stored crossed-out price", async () => {
    const { service: stock, writes } = service();
    await expect(stock.update(access, "p1", { priceCents: 20 })).rejects.toMatchObject({ status: 400 });
    expect(writes).toHaveLength(0);
  });
});
