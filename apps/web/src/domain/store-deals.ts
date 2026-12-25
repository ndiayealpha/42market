import { computeDiscountPercent } from "@/src/domain/catalog";
import type { LoyaltyTier } from "@/src/domain/profile";
import type { PromoProduct } from "@/src/domain/promotions";

/** The mono-store Click & Collect pickup config (D1's meta chips). The delay itself comes from the platform rules (`usePickupTime`), never typed here. */
export const EXPRESS_PICKUP_CONFIG = {
  freeFeeLabel: "0 € de frais de retrait",
};

export type DealLabelTone = "neutral" | "success" | "warning" | "danger";

export interface DealLabel {
  text: string;
  tone: DealLabelTone;
}

/**
 * A promo product on the global "Bons plans par épiceries" page — same
 * shape as `PromoProduct`, plus the footer's short colored label (shown
 * there instead of the "+" sitting on the image, unlike the per-store Page
 * B). `badge` is optional here (unlike `PromoProduct`, where it's
 * required): the deal preset falls back to a computed discount percent
 * when a product has none (rule: "sans badge fourni, retombe sur le %
 * calculé", incohérence #3).
 */
export interface DealProduct extends Omit<PromoProduct, "badge"> {
  badge?: PromoProduct["badge"];
  dealLabel?: DealLabel;
}

export interface StoreDealsSummary {
  slug: string;
  name: string;
  address: string;
  pickupMinutes: number;
  tagline: string;
  promoCount: number;
  /** The ranking key (rule: "remise maximale décroissante") — the single highest discount percent among this store's deal products. */
  maxDiscountPercent: number;
  products: DealProduct[];
}

/**
 * "N boutiques en promotion": a shop counts once at least one of its promos
 * can actually be bought (in stock). The API applies the same rule itself —
 * its promo lists and counters (`/promotions/*`, the shop cards' promo pill,
 * `filter=promo`) only hold promotions that run AND are in stock — so the
 * pages agree; this stays as a guard on the lists the page receives.
 */
export function countStoresWithPurchasablePromos(stores: Pick<StoreDealsSummary, "products">[]): number {
  return stores.filter(hasPurchasablePromo).length;
}

/** Same rule, per shop: the /main/bons-plans page only lists the shops it counts (one with no promo left in stock is left out). */
export function hasPurchasablePromo(store: Pick<StoreDealsSummary, "products">): boolean {
  return store.products.some((product) => !product.isOutOfStock);
}

/** "42 promos" / "1 promo" — fr-FR treats 0 as plural, same convention as the rest of the app. */
export function formatPromoCountLabel(count: number): string {
  return count === 1 ? "1 promo" : `${count} promos`;
}

/** Pure, tested: highest discount first (rule: "ordre des tuiles = ordre des sections = remise maximale décroissante"). */
export function rankStoresByMaxDiscount(stores: StoreDealsSummary[]): StoreDealsSummary[] {
  return [...stores].sort((a, b) => b.maxDiscountPercent - a.maxDiscountPercent);
}

/**
 * Driven by a promo banner's own `?remise=` link (`PromoItem.minDiscountPercent`
 * in `PromoSection.data.ts`) — "diriger vers des pages de produits avec le
 * même promo" (a card advertising "jusqu'à -50%" should land on real
 * products that are actually deeply discounted, not just any promo). The
 * threshold is real, computed from each product's own `price`/
 * `compareAtPrice` — never a fabricated tag. A store with no product left
 * is dropped entirely (same "section ET tuile absentes" rule as the
 * unfiltered page), not shown empty.
 */
/** Validates the `?remise=` URL param — an absent, non-numeric, or out-of-range value means "no filter" (0), same leniency as the other listing pages' `parse*` helpers. */
export function parseMinDiscountPercent(value: string | string[] | undefined): number {
  const parsed = typeof value === "string" ? Number.parseInt(value, 10) : NaN;
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 100 ? parsed : 0;
}

export function filterDealsByMinDiscount(stores: StoreDealsSummary[], minDiscountPercent: number): StoreDealsSummary[] {
  return stores
    .map((store) => {
      const products = store.products.filter((product) => computeDiscountPercent(product.price, product.compareAtPrice ?? 0) >= minDiscountPercent);
      return { ...store, products, promoCount: products.length };
    })
    .filter((store) => store.products.length > 0);
}

export type DealsBlock = { kind: "store"; store: StoreDealsSummary } | { kind: "loyalty-banner" };

/**
 * Assembles the page's section order: stores (already ranked) with the
 * loyalty banner (D4) inserted after the 2nd store, or appended at the end
 * if there are fewer than 2 — a pure union-typed list, rendered by an
 * exhaustive switch (rule: "fonction pure d'assemblage de blocs typés").
 * The banner is omitted entirely once the user already has an active
 * loyalty card (rule 10's "ou Voir ma cagnotte" alternative is not
 * implemented — see compte-rendu).
 */
/** The anchor id a `StoreDealsTile` links to and its matching `StoreDealsSection` renders — one function, not a string template repeated at both call sites. */
export function getStoreDealsAnchorId(slug: string): string {
  return `boutique-${slug}`;
}

export function assembleDealsBlocks(stores: StoreDealsSummary[], loyaltyTier: LoyaltyTier): DealsBlock[] {
  const storeBlocks: DealsBlock[] = stores.map((store) => ({ kind: "store", store }));
  if (loyaltyTier === "vip") return storeBlocks;

  const insertAt = Math.min(2, storeBlocks.length);
  return [...storeBlocks.slice(0, insertAt), { kind: "loyalty-banner" }, ...storeBlocks.slice(insertAt)];
}
