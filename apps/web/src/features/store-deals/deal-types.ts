import { computeDiscountPercent } from "@/src/domain/catalog";
import { formatPromoBadge } from "@/src/domain/promotions";
import type { DealProduct, StoreDealsSummary } from "@/src/domain/store-deals";

/**
 * The kinds of deal the "Bons plans par épiceries" rail can filter on — only
 * those the data really tells apart: a running flash sale (`isFlashSale`) and
 * a short-dated product (the "Anti-gaspi" badge). The mockup's "Lots & Duos"
 * has no matching data (no multibuy offer exists in the API) and is left out.
 */
export type DealType = "all" | "flash" | "anti-gaspi";

export const DEAL_TYPES: DealType[] = ["all", "flash", "anti-gaspi"];

export const DEAL_TYPE_LABELS: Record<DealType, string> = {
  all: "Tous les bons plans",
  flash: "Ventes Flash",
  "anti-gaspi": "Anti-gaspi",
};

/** Unknown/missing value → "all", never a crash. */
export function parseDealType(value: string | null | undefined): DealType {
  return DEAL_TYPES.includes(value as DealType) ? (value as DealType) : "all";
}

function isAntiGaspi(product: DealProduct): boolean {
  return product.badge?.kind === "label" && product.badge.text === "Anti-gaspi";
}

export function matchesDealType(product: DealProduct, type: DealType): boolean {
  switch (type) {
    case "all":
      return true;
    case "flash":
      return product.isFlashSale === true;
    case "anti-gaspi":
      return isAntiGaspi(product);
    default: {
      const exhaustive: never = type;
      throw new Error(`Unhandled deal type: ${JSON.stringify(exhaustive)}`);
    }
  }
}

/**
 * Keeps the matching products; a store left with none is dropped (same
 * "section ET tuile absentes" rule as the unfiltered page). `promoCount`
 * becomes the number of matching products listed (the tiles' "n promos").
 */
export function filterStoresByDealType(stores: StoreDealsSummary[], type: DealType): StoreDealsSummary[] {
  if (type === "all") return stores;
  return stores
    .map((store) => {
      const products = store.products.filter((product) => matchesDealType(product, type));
      return { ...store, products, promoCount: products.length };
    })
    .filter((store) => store.products.length > 0);
}

/**
 * The left rail's counts (whatever the active type): "all" is the shops' real
 * promo totals (`promoCount`); flash / anti-gaspi are counted on the products
 * listed (the rail's per-shop sample).
 */
export function countDealsByType(stores: StoreDealsSummary[]): Record<DealType, number> {
  const products = stores.flatMap((store) => store.products);
  return {
    all: stores.reduce((sum, store) => sum + store.promoCount, 0),
    flash: products.filter((product) => matchesDealType(product, "flash")).length,
    "anti-gaspi": products.filter((product) => matchesDealType(product, "anti-gaspi")).length,
  };
}

/**
 * The card's red vignette, from real data only: the product's own badge
 * ("-23%", "Anti-gaspi"), its computed discount when it has none, with
 * "Flash" appended for a running flash sale and the discount appended to
 * "Anti-gaspi" — never an invented "2 pour 4,50 €".
 */
export function formatDealBadge(product: DealProduct): string | null {
  const percent = product.compareAtPrice ? computeDiscountPercent(product.price, product.compareAtPrice) : 0;
  if (isAntiGaspi(product)) return percent > 0 ? `Anti-gaspi -${percent}%` : "Anti-gaspi";
  const base = product.badge ? formatPromoBadge(product.badge) : percent > 0 ? `-${percent}%` : null;
  if (!base) return product.isFlashSale ? "Flash" : null;
  return product.isFlashSale ? `${base} Flash` : base;
}
