import type { MerchantStockItemDto } from "@42markets/contracts";

import type { Media } from "@/src/domain/store-merchandising";

/**
 * The merchant back-office's "Stocks" screen is one page with 6 filter
 * chips, not 6 separate screens — each chip is a different lens over the
 * same inventory (same shape as `FavoritesTab`/`NotificationStatusFilter`:
 * URL-driven, see `MerchantStocksView`). Counts next to each label come
 * from `countStockItemsByFilter`, never hardcoded.
 */
export type StockFilter = "actifs" | "stock-bas" | "rupture" | "promo" | "date-courte" | "nouveautes";

export const STOCK_FILTER_CONFIG: Record<StockFilter, { label: string; pageTitle: string }> = {
  actifs: { label: "Actifs", pageTitle: "Gestion de stocks" },
  "stock-bas": { label: "Stock bas", pageTitle: "Stocks bas" },
  rupture: { label: "Ruptures", pageTitle: "Rupture de stocks" },
  promo: { label: "En promo", pageTitle: "Promotions" },
  "date-courte": { label: "Date courte", pageTitle: "Dates courtes" },
  nouveautes: { label: "Nouveautés", pageTitle: "Nouveauté et arrivages" },
};

export function parseStockFilter(value: string | undefined): StockFilter {
  if (value && value in STOCK_FILTER_CONFIG) return value as StockFilter;
  return "actifs";
}

/** Computed by apps/api — `merchantStockItemDtoSchema.status` in @42markets/contracts. */
export type StockStatus = MerchantStockItemDto["status"];

/** A short colored callout on the card — e.g. "Urgent", "À vendre aujourd'hui", "Arrivage matin". Never fabricated: absent when the item has nothing urgent to say. */
export interface StockBadge {
  label: string;
  tone: "danger" | "warning" | "info" | "success";
}

/**
 * One merchant inventory line. Most fields are optional because the 6
 * filter views each surface a different subset (a "nouveautés" item has
 * no `lowStockThreshold`, a "rupture" item has no `expirationDateIso`) —
 * never fabricate a field a given item doesn't genuinely have.
 */
export interface MerchantStockItem {
  id: string;
  name: string;
  image: Media;
  category: string;
  origin?: string;
  detail?: string;
  sku?: string;
  packagingLabel: string;
  price: number;
  compareAtPrice?: number;
  discountPercent?: number;
  isActive: boolean;
  stockQuantity: number;
  stockUnit: string;
  lowStockThreshold?: number;
  status: StockStatus;
  badge?: StockBadge;
  tags: string[];
  isPromo: boolean;
  isShortDated: boolean;
  isNew: boolean;
  expirationDateIso?: string;
  arrivalLabel?: string;
  /** "Alloué à l'offre" on the fiche produit — out of `stockQuantity`. */
  allocatedQuantity?: number;
  promoStartIso?: string;
  promoEndIso?: string;
}

const STATUS_BY_FILTER: Partial<Record<StockFilter, StockStatus>> = {
  "stock-bas": "low-stock",
  rupture: "out-of-stock",
};

/** Pure, testable — the one place that turns a filter chip into a predicate (rule O: no per-screen `if` scattered across views). */
export function matchesStockFilter(item: MerchantStockItem, filter: StockFilter): boolean {
  switch (filter) {
    case "actifs":
      return item.isActive;
    case "stock-bas":
      return item.status === STATUS_BY_FILTER["stock-bas"];
    case "rupture":
      return item.status === STATUS_BY_FILTER.rupture;
    case "promo":
      return item.isPromo;
    case "date-courte":
      return item.isShortDated;
    case "nouveautes":
      return item.isNew;
    default: {
      const exhaustive: never = filter;
      throw new Error(`Unhandled stock filter: ${JSON.stringify(exhaustive)}`);
    }
  }
}

export function filterStockItems(items: MerchantStockItem[], filter: StockFilter): MerchantStockItem[] {
  return items.filter((item) => matchesStockFilter(item, filter));
}

export interface StockFilterCounts {
  actifs: number;
  "stock-bas": number;
  rupture: number;
  promo: number;
  "date-courte": number;
  nouveautes: number;
}

export function countStockItemsByFilter(items: MerchantStockItem[]): StockFilterCounts {
  const filters = Object.keys(STOCK_FILTER_CONFIG) as StockFilter[];
  return filters.reduce((counts, filter) => {
    counts[filter] = filterStockItems(items, filter).length;
    return counts;
  }, {} as StockFilterCounts);
}

/** "8 kg dispo" / "5 cartons dispo" — the stock-level line shown on date-courte cards. */
export function formatStockAvailability(item: Pick<MerchantStockItem, "stockQuantity" | "stockUnit">): string {
  return `${item.stockQuantity} ${item.stockUnit} dispo`;
}

const QUICK_DISCOUNT_PERCENTS = [10, 20, 30] as const;
/** The 4 "Remise express" tiles on the anti-gaspi screen — the 3rd (-50%) is the recommended one, same spirit as checkout's recommended slot. */
const ANTI_GASPI_DISCOUNT_PERCENTS = [30, 40, 50, 70] as const;

export function getQuickDiscountPercents(): readonly number[] {
  return QUICK_DISCOUNT_PERCENTS;
}

export function getAntiGaspiDiscountPercents(): readonly number[] {
  return ANTI_GASPI_DISCOUNT_PERCENTS;
}

export function applyDiscountPercent(price: number, percent: number): number {
  return Math.round(price * (1 - percent / 100) * 100) / 100;
}

export interface AntiGaspiDeadlineOption {
  id: string;
  label: string;
  dateIso: string;
  recommended?: boolean;
}

/** "Aujourd'hui / Demain / Dans 2 jours / Dans 3 jours" — computed from `now`, never hardcoded, so the screen is correct whenever it's opened. */
export function buildAntiGaspiDeadlineOptions(now: Date): AntiGaspiDeadlineOption[] {
  const dayMs = 24 * 60 * 60 * 1000;
  const labels = ["Aujourd'hui", "Demain", "Dans 2 jours", "Dans 3 jours"];
  return labels.map((label, index) => ({
    id: `day-${index}`,
    label,
    dateIso: new Date(now.getTime() + index * dayMs).toISOString(),
    recommended: index === 1,
  }));
}
