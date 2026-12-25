import { eurosToCents, exceedsMaxPromoDiscount, PROMO_DISCOUNT_MESSAGE, PROMO_WINDOW_MESSAGE } from "@42markets/contracts";

import { AppError } from "../common/app-error.js";

export interface PromoValues {
  price: number;
  compareAtPrice: number | null;
  promoStartsAt: Date | null;
  promoEndsAt: Date | null;
}

/**
 * The promotion invariants on the values a stock edit leaves behind (patch
 * merged over the stored product). The depth and window checks only run when
 * the edit touches prices / dates, so an older promotion never blocks an
 * unrelated edit (stock, photo…).
 */
export function assertValidPromo(promo: PromoValues, touched: { pricing: boolean; window: boolean }): void {
  // A window needs a start before its end (an empty one would never run).
  if (touched.window && promo.promoStartsAt && promo.promoEndsAt && promo.promoEndsAt <= promo.promoStartsAt) {
    throw AppError.badRequest("INVALID_PROMO_WINDOW", PROMO_WINDOW_MESSAGE, [{ field: "promoEndsAtIso", message: PROMO_WINDOW_MESSAGE }]);
  }
  if (promo.compareAtPrice == null) return;
  if (promo.compareAtPrice <= promo.price) {
    const message = "Le prix barré doit être supérieur au prix de vente.";
    throw AppError.badRequest("INVALID_PROMO_PRICE", message, [{ field: "compareAtPrice", message }]);
  }
  if (touched.pricing && exceedsMaxPromoDiscount(eurosToCents(promo.price), eurosToCents(promo.compareAtPrice))) {
    throw AppError.badRequest("INVALID_PROMO_DISCOUNT", PROMO_DISCOUNT_MESSAGE, [{ field: "compareAtPrice", message: PROMO_DISCOUNT_MESSAGE }]);
  }
}
