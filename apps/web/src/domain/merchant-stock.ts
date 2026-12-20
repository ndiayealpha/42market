import type { MerchantStockItemDto, MerchantStockSortDto, ProductTagDto } from "@42markets/contracts";

import { formatEditorialTag } from "@/src/domain/catalog";
import type { Media } from "@/src/domain/store-merchandising";

/**
 * The merchant back-office's "Stocks" screen is one page with 6 filter
 * chips, not 6 separate screens — each chip is a different lens over the
 * same inventory (same shape as `FavoritesTab`/`NotificationStatusFilter`:
 * URL-driven, see `MerchantStocksView`). Counts next to each label come
 * from `countStockItemsByFilter`, never hardcoded.
 */
export type StockFilter = "actifs" | "stock-bas" | "rupture" | "promo" | "date-courte" | "nouveautes";

export const STOCK_FILTER_CONFIG: Record<StockFilter, { label: string; pageTitle: string; searchPlaceholder: string }> = {
  actifs: { label: "Actifs", pageTitle: "Gestion de stocks", searchPlaceholder: "Rechercher un produit, SKU, origine…" },
  "stock-bas": { label: "Stock bas", pageTitle: "Stocks bas", searchPlaceholder: "Rechercher un produit, SKU, origine…" },
  rupture: { label: "Rupture", pageTitle: "Rupture de stocks", searchPlaceholder: "Rechercher un produit, SKU, origine…" },
  promo: { label: "En promo", pageTitle: "Promotions & Offres", searchPlaceholder: "Rechercher une promotion, produit…" },
  "date-courte": { label: "Date courte", pageTitle: "Dates courtes", searchPlaceholder: "Rechercher un produit, SKU, origine…" },
  nouveautes: { label: "Nouveautés", pageTitle: "Nouveautés & arrivages", searchPlaceholder: "Rechercher un arrivage, produit…" },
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
  /** The public product page's slug (`routes.main.epicerieProduit`). */
  slug: string;
  /**
   * The shared 42 Markets reference sheet this listing comes from: its name,
   * photo, description and packaging are read-only here (only price, stock
   * and availability belong to the shop). Absent on a legacy listing.
   */
  catalog?: { id: string; reference: string; brand?: string; gtin?: string };
  name: string;
  image: Media;
  /** The shop's extra photos, shown after `image` on the product page. */
  gallery?: string[];
  category: string;
  aisleSlug: string;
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
  /** The editorial badge customers see (raw value, see `formatEditorialTag`). */
  tag?: ProductTagDto;
  isPromo: boolean;
  isShortDated: boolean;
  isNew: boolean;
  expirationDateIso?: string;
  arrivalLabel?: string;
  /** "Alloué à l'offre" on the fiche produit — out of `stockQuantity`. */
  allocatedQuantity?: number;
  promoStartIso?: string;
  promoEndIso?: string;
  createdAtIso: string;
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

/**
 * "Aujourd'hui / Demain / Dans 2 jours / Dans 3 jours" — computed from
 * `now`, never hardcoded. Each deadline is the END of that day (23:59):
 * it becomes the product's DDM and the end of its flash price, so the
 * offer stops on its own when the day is over.
 */
export function buildAntiGaspiDeadlineOptions(now: Date): AntiGaspiDeadlineOption[] {
  const labels = ["Aujourd'hui", "Demain", "Dans 2 jours", "Dans 3 jours"];
  return labels.map((label, index) => ({
    id: `day-${index}`,
    label,
    dateIso: new Date(now.getFullYear(), now.getMonth(), now.getDate() + index, 23, 59, 0).toISOString(),
    recommended: index === 1,
  }));
}

// ── Stocks list: sort, badges, per-row wording ─────────────────────────────

export type StockSort = MerchantStockSortDto;

/** The "Tri d'affichage" options of the inventory filters panel — each one a real `ORDER BY` in apps/api. */
export const STOCK_SORT_OPTIONS: ReadonlyArray<{ value: StockSort; label: string; hint: string }> = [
  { value: "rayon", label: "Par rayon", hint: "Rayon puis nom (A → Z)" },
  { value: "urgence", label: "Niveau d'urgence de réassort", hint: "Stock le plus bas d'abord" },
  { value: "recent", label: "Derniers produits ajoutés", hint: "Les plus récents d'abord" },
  { value: "prix-asc", label: "Prix croissant", hint: "Du moins cher au plus cher" },
  { value: "prix-desc", label: "Prix décroissant", hint: "Du plus cher au moins cher" },
];

export function parseStockSort(value: string | undefined): StockSort {
  return STOCK_SORT_OPTIONS.some((option) => option.value === value) ? (value as StockSort) : "rayon";
}

/** Every editorial badge a merchant can put on a product (the one `tag` customers see on its card). */
export const PRODUCT_TAG_OPTIONS: ReadonlyArray<{ value: ProductTagDto; label: string }> = (
  ["arrivage", "frais", "mur-a-point", "top-vente", "artisanal", "fort", "parfume-doux", "en-cas"] as const
).map((value) => ({ value, label: formatEditorialTag(value) }));

/** Units left as a share of the low-stock threshold, 0–100 (null without a threshold). */
export function stockLevelPercent(item: Pick<MerchantStockItem, "stockQuantity" | "lowStockThreshold">): number | null {
  if (!item.lowStockThreshold || item.lowStockThreshold <= 0) return null;
  return Math.max(0, Math.min(100, Math.round((item.stockQuantity / item.lowStockThreshold) * 100)));
}

/** At or under a quarter of the threshold: "Urgent" rather than "Stock bas". */
export function isStockUrgent(item: Pick<MerchantStockItem, "stockQuantity" | "lowStockThreshold">): boolean {
  const percent = stockLevelPercent(item);
  return percent !== null && percent <= 25;
}

/** True when the product needs restocking: sold out, or at/under its threshold. */
export function needsRestock(item: Pick<MerchantStockItem, "status">): boolean {
  return item.status !== "active";
}

/** "14 cartons" — quantity and the product's own stock unit. */
export function formatStockQuantity(quantity: number, unit: string): string {
  return `${quantity} ${unit}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** Whole calendar days from `now` to `iso` (0 = today, 1 = tomorrow, -1 = yesterday). */
export function calendarDaysUntil(iso: string, now: Date): number {
  return Math.round((startOfDay(new Date(iso)) - startOfDay(now)) / DAY_MS);
}

export interface ExpiryLabel {
  /** "Ce soir (20h)", "Demain", "Dans 2 jours", "Dépassée". */
  label: string;
  tone: "danger" | "warning" | "neutral";
  daysLeft: number;
}

/** The "Échéance DDM" of a short-dated product, from its real expiry date. */
export function describeExpiry(iso: string, now: Date): ExpiryLabel {
  const date = new Date(iso);
  const daysLeft = calendarDaysUntil(iso, now);
  if (date.getTime() < now.getTime()) return { label: "Dépassée", tone: "danger", daysLeft };
  if (daysLeft <= 0) {
    const hours = date.getHours();
    return { label: hours >= 17 ? `Ce soir (${hours}h)` : `Aujourd'hui (${hours}h)`, tone: "danger", daysLeft: 0 };
  }
  if (daysLeft === 1) return { label: "Demain", tone: "warning", daysLeft };
  return { label: `Dans ${daysLeft} jours`, tone: "neutral", daysLeft };
}

/** "Ajouté aujourd'hui" / "Ajouté hier" / "Ajouté il y a 5 jours" — from `createdAtIso`. */
export function formatAddedSince(iso: string, now: Date): string {
  const days = -calendarDaysUntil(iso, now);
  if (days <= 0) return "Ajouté aujourd'hui";
  if (days === 1) return "Ajouté hier";
  return `Ajouté il y a ${days} jours`;
}

/** "Prix rond": the nearest 10 cents (3,87 € → 3,90 €). */
export function roundPrice(price: number): number {
  return Math.round(price * 10) / 10;
}

/** The shop-window poster's eyebrow — only claims what is true of the product. */
export function posterEyebrow(item: Pick<MerchantStockItem, "isNew" | "isPromo" | "isShortDated" | "tag">): string {
  if (item.isShortDated && item.isPromo) return "Anti-gaspi";
  if (item.isNew) return "Nouvel arrivage";
  if (item.isPromo) return "Promotion";
  if (item.tag) return formatEditorialTag(item.tag);
  return "En rayon";
}

/** Same rule as apps/api `NEW_PRODUCT_DAYS` (catalog/product-rules.ts): a product is a "nouveauté" for 14 days after it was added. */
export const NEW_PRODUCT_DAYS = 14;

/** "1,6 k€" for the Stocks KPI strip — compact above 10 000 €, exact below. */
export function formatStockValue(amount: number): string {
  if (amount < 10_000) return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(amount);
  return new Intl.NumberFormat("fr-FR", { notation: "compact", style: "currency", currency: "EUR", maximumFractionDigits: 1 }).format(amount);
}

/** The WhatsApp message of "Diffuser sur WhatsApp" / "Story": the real price (and promo), then the public product page. */
export function buildProductShareText(item: Pick<MerchantStockItem, "name" | "price" | "compareAtPrice" | "isPromo" | "packagingLabel">, shopName: string, productUrl: string): string {
  const price = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(item.price);
  const was = item.isPromo && item.compareAtPrice ? ` au lieu de ${new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(item.compareAtPrice)}` : "";
  return `${item.name} (${item.packagingLabel}) : ${price}${was} chez ${shopName}. À réserver en Click & Collect : ${productUrl}`;
}

/** `https://wa.me/?text=…` — opens WhatsApp (app or web) with the message prefilled, the merchant picks the contacts/status. */
export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/**
 * Mirrors apps/api's `SHOP_PERMISSIONS` + suspension rule for `stock:write`
 * (merchant/shop-access.ts): OWNER and MANAGER may edit the stock, MEMBER
 * only reads it, and a suspended shop is read-only. UI only — the API
 * enforces it on every call regardless.
 */
export function canEditStock(shop: { role: "OWNER" | "MANAGER" | "MEMBER"; status: "PENDING" | "ACTIVE" | "SUSPENDED" } | null): boolean {
  return Boolean(shop && shop.role !== "MEMBER" && shop.status !== "SUSPENDED");
}

// ── Fiche produit draft ────────────────────────────────────────────────────

/** The fiche produit's editable state (strings for what the merchant types). Nothing is saved before "Enregistrer". */
export interface MerchantProductSheetDraft {
  isActive: boolean;
  /** "Prix habituel" — the crossed-out price while a promo runs, the selling price otherwise. */
  referencePrice: string;
  /** "Prix final" shown to customers. */
  price: string;
  isPromo: boolean;
  /** `yyyy-mm-dd` (local) or "" for none. */
  promoStart: string;
  promoEnd: string;
  stockQuantity: number;
  lowStockThreshold: string;
  expiry: string;
  tag?: ProductTagDto;
}

/** Parses "3,50" as well as "3.50" — French keyboards type a comma. */
export function parseAmount(value: string): number {
  return Number(value.replace(",", ".").trim());
}

const pad = (value: number) => String(value).padStart(2, "0");

/** ISO instant → `yyyy-mm-dd` in local time (a `<input type="date">` value). */
export function toDateInputValue(iso: string | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** `yyyy-mm-dd` → the start (00:00) or end (23:59) of that local day, as ISO; undefined for "". */
export function fromDateInputValue(value: string, edge: "start" | "end"): string | undefined {
  if (!value) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  return (edge === "start" ? new Date(year, month - 1, day, 0, 0, 0) : new Date(year, month - 1, day, 23, 59, 0)).toISOString();
}

export function draftFromStockItem(item: MerchantStockItem): MerchantProductSheetDraft {
  return {
    isActive: item.isActive,
    referencePrice: (item.isPromo && item.compareAtPrice ? item.compareAtPrice : item.price).toFixed(2),
    price: item.price.toFixed(2),
    isPromo: item.isPromo,
    promoStart: toDateInputValue(item.promoStartIso),
    promoEnd: toDateInputValue(item.promoEndIso),
    stockQuantity: item.stockQuantity,
    lowStockThreshold: item.lowStockThreshold != null ? String(item.lowStockThreshold) : "",
    expiry: toDateInputValue(item.expirationDateIso),
    tag: item.tag,
  };
}

/**
 * The fiche's draft → one patch. With a promo the "prix habituel" becomes
 * the crossed-out price and the final price the selling price; without
 * one, the habitual price is sold as is and the crossed-out price cleared.
 * Returns an error message instead when the draft can't be saved.
 */
export function draftToStockPatch(draft: MerchantProductSheetDraft): { patch: Partial<MerchantStockItem> } | { error: string } {
  const reference = parseAmount(draft.referencePrice);
  const price = parseAmount(draft.price);
  const threshold = draft.lowStockThreshold.trim() === "" ? undefined : Number(draft.lowStockThreshold);
  if (!Number.isFinite(reference) || reference <= 0) return { error: "Prix habituel invalide." };
  if (threshold !== undefined && (!Number.isInteger(threshold) || threshold < 0)) return { error: "Seuil d'alerte invalide." };
  if (draft.isPromo && (!Number.isFinite(price) || price <= 0 || price >= reference)) return { error: "Le prix final doit être inférieur au prix habituel pendant une promotion." };
  if (draft.isPromo && draft.promoStart && draft.promoEnd && draft.promoEnd < draft.promoStart) return { error: "La fin de l'offre doit suivre son début." };

  const common: Partial<MerchantStockItem> = {
    isActive: draft.isActive,
    stockQuantity: draft.stockQuantity,
    ...(threshold !== undefined ? { lowStockThreshold: threshold } : {}),
    expirationDateIso: fromDateInputValue(draft.expiry, "end"),
    tag: draft.tag,
  };
  if (!draft.isPromo) return { patch: { ...common, isPromo: false, price: reference, promoStartIso: undefined, promoEndIso: undefined } };
  return {
    patch: {
      ...common,
      isPromo: true,
      price: Math.round(price * 100) / 100,
      compareAtPrice: Math.round(reference * 100) / 100,
      promoStartIso: fromDateInputValue(draft.promoStart, "start"),
      promoEndIso: fromDateInputValue(draft.promoEnd, "end"),
    },
  };
}
