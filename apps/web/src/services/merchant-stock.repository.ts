import type {
  AddCatalogProductInput,
  CatalogListingResponse,
  CatalogProductDto,
  CatalogSearchResponse,
  CreateCatalogProductInput,
  MerchantAisleDto,
  MerchantAntiGaspiSummaryDto,
  MerchantFlashAlertResponse,
  MerchantStockItemDto,
  MerchantStockPageResponse,
  ProductTagDto,
} from "@42markets/contracts";

import { formatEditorialTag } from "@/src/domain/catalog";
import type { MerchantStockItem, StockBadge, StockFilter, StockFilterCounts, StockSort } from "@/src/domain/merchant-stock";
import { merchantApi, MerchantApiError } from "@/src/lib/backend/merchant-api";

export interface MerchantStockPage {
  items: MerchantStockItem[];
  nextCursor: number | null;
  totalCount: number;
  /** Every chip's count over the whole catalog. */
  counts: StockFilterCounts;
  /** The Stocks header figures (products, aisles, stock value, restock alerts). */
  summary: MerchantStockSummary;
}

export type MerchantStockSummary = MerchantStockPageResponse["summary"];

/** The inventory filters panel's choices, on top of the chip and the search. */
export interface StockListFilters {
  /** Aisle slug. */
  rayon?: string;
  tag?: ProductTagDto;
  sort?: StockSort;
}

export interface MerchantStockRepository {
  /** One page of a Stocks chip, filtered (and searched by name/SKU) by apps/api. */
  getPage(params: { filter: StockFilter; search?: string; cursor?: number; limit?: number } & StockListFilters): Promise<MerchantStockPage>;
  /** The shop's aisles, with how many products each holds. */
  getAisles(): Promise<MerchantAisleDto[]>;
  /** The global 42 Markets catalog (name, brand, barcode or reference), each result flagged when the shop already sells it. */
  searchCatalog(params: { q: string; rayon?: string; cursor?: number; limit?: number }): Promise<CatalogSearchResponse>;
  /** Lists an existing reference sheet in the shop at its own price/stock. */
  addFromCatalog(input: AddCatalogProductInput): Promise<CatalogListing>;
  /** "Produit introuvable ?" — creates the sheet (or reuses an identical one) and the shop's listing. */
  createProduct(input: CreateCatalogProductInput): Promise<CatalogListing>;
  /** Refused by apps/api while the product is in an open order (deactivate it instead). */
  deleteItem(id: string): Promise<void>;
  getItem(id: string): Promise<MerchantStockItem | null>;
  /** The "Date courte" banner's figures, over the whole catalog. */
  getAntiGaspiSummary(): Promise<MerchantAntiGaspiSummaryDto>;
  /** Notifies the shop's followers about its short-dated products on sale (once per 24 h). */
  sendFlashAlert(): Promise<MerchantFlashAlertResponse>;
  updateItem(id: string, patch: Partial<MerchantStockItem>): Promise<MerchantStockItem>;
}

export interface CatalogListing {
  product: MerchantStockItem;
  catalogProduct: CatalogProductDto;
  reusedExisting: boolean;
}

function toCatalogListing(dto: CatalogListingResponse): CatalogListing {
  return { product: toStockItem(dto.product), catalogProduct: dto.catalogProduct, reusedExisting: dto.reusedExisting };
}

/** A callout only when the item really has something urgent to say — derived from its computed states, never stored. */
function deriveBadge(dto: MerchantStockItemDto): StockBadge | undefined {
  if (dto.isActive && dto.stockQuantity === 0) return { label: "Rupture", tone: "danger" };
  if (dto.isShortDated) return { label: "À vendre rapidement", tone: "warning" };
  if (dto.status === "low-stock") return { label: "Stock bas", tone: "danger" };
  if (dto.isNew) return { label: "Nouveauté", tone: "info" };
  return undefined;
}

const roundCents = (value: number) => Math.round(value * 100) / 100;

export function toStockItem(dto: MerchantStockItemDto): MerchantStockItem {
  const discountPercent = dto.isPromo && dto.compareAtPrice ? Math.round((1 - dto.price / dto.compareAtPrice) * 100) : undefined;
  return {
    id: dto.id,
    slug: dto.slug,
    catalog: dto.catalogProductId && dto.reference ? { id: dto.catalogProductId, reference: dto.reference, brand: dto.brand ?? undefined, gtin: dto.gtin ?? undefined } : undefined,
    name: dto.name,
    image: { src: dto.imageUrl ?? undefined, alt: dto.name },
    gallery: dto.galleryImageUrls,
    category: dto.aisleLabel,
    aisleSlug: dto.aisleSlug,
    origin: dto.origin ?? undefined,
    detail: dto.description || undefined,
    sku: dto.sku ?? undefined,
    packagingLabel: dto.packagingLabel,
    price: dto.price,
    compareAtPrice: dto.compareAtPrice ?? undefined,
    discountPercent,
    isActive: dto.isActive,
    stockQuantity: dto.stockQuantity,
    stockUnit: dto.stockUnit,
    lowStockThreshold: dto.lowStockThreshold,
    status: dto.status,
    badge: deriveBadge(dto),
    tags: dto.tag ? [formatEditorialTag(dto.tag)] : [],
    tag: dto.tag ?? undefined,
    isPromo: dto.isPromo,
    isShortDated: dto.isShortDated,
    isNew: dto.isNew,
    expirationDateIso: dto.expiresAtIso ?? undefined,
    allocatedQuantity: dto.allocatedQuantity,
    promoStartIso: dto.promoStartsAtIso ?? undefined,
    promoEndIso: dto.promoEndsAtIso ?? undefined,
    createdAtIso: dto.createdAtIso,
  };
}

/**
 * Turns the screens' `Partial<MerchantStockItem>` patch into what the API
 * stores. Derived fields (`status`, `isShortDated`, `isNew`, `badge`) are
 * never sent — the API recomputes them. A `discountPercent` is applied to
 * the reference price (the crossed-out one), which becomes `compareAtPrice`.
 */
export function toStockPatch(current: MerchantStockItem, patch: Partial<MerchantStockItem>): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (patch.name !== undefined) body.name = patch.name;
  if (patch.packagingLabel !== undefined) body.packagingLabel = patch.packagingLabel;
  if (patch.isActive !== undefined) body.isActive = patch.isActive;
  if (patch.stockQuantity !== undefined) body.stockQuantity = patch.stockQuantity;
  if (patch.lowStockThreshold !== undefined) body.lowStockThreshold = patch.lowStockThreshold;
  if (patch.price !== undefined) body.price = patch.price;
  if ("compareAtPrice" in patch) body.compareAtPrice = patch.compareAtPrice ?? null;
  if (patch.image !== undefined) body.imageUrl = patch.image.src ?? null;
  if (patch.gallery !== undefined) body.galleryImageUrls = patch.gallery;
  if ("expirationDateIso" in patch) body.expiresAtIso = patch.expirationDateIso ? new Date(patch.expirationDateIso).toISOString() : null;
  if ("tag" in patch) body.tag = patch.tag ?? null;

  if (patch.isPromo === false) {
    body.compareAtPrice = null;
  } else if (patch.discountPercent !== undefined && patch.discountPercent > 0) {
    const reference = patch.compareAtPrice ?? current.compareAtPrice ?? current.price;
    body.compareAtPrice = reference;
    body.price = roundCents(reference * (1 - patch.discountPercent / 100));
    // A fresh promo starts now: drop any window left over from an expired one.
    if (!current.isPromo) {
      body.promoStartsAtIso = null;
      body.promoEndsAtIso = null;
    }
  }
  if ("promoStartIso" in patch) body.promoStartsAtIso = patch.promoStartIso ?? null;
  if ("promoEndIso" in patch) body.promoEndsAtIso = patch.promoEndIso ?? null;
  // The selling price travels as integer cents (apps/api validates it there).
  if (typeof body.price === "number") {
    body.priceCents = Math.round(body.price * 100);
    delete body.price;
  }
  return body;
}

/** The active shop's products (`/api/merchant/products*` → apps/api) — the same rows the customer catalog shows. */
export const merchantStockRepository: MerchantStockRepository = {
  async getPage({ filter, search, cursor = 0, limit, rayon, tag, sort }) {
    const params = new URLSearchParams({ filtre: filter, cursor: String(cursor) });
    if (search?.trim()) params.set("q", search.trim());
    if (limit) params.set("limit", String(limit));
    if (rayon) params.set("rayon", rayon);
    if (tag) params.set("tag", tag);
    if (sort && sort !== "rayon") params.set("tri", sort);
    const data = await merchantApi<MerchantStockPageResponse>(`products?${params.toString()}`);
    return { items: data.items.map(toStockItem), nextCursor: data.nextCursor, totalCount: data.totalCount, counts: data.counts, summary: data.summary };
  },

  async getAisles() {
    return (await merchantApi<{ aisles: MerchantAisleDto[] }>("aisles")).aisles;
  },

  async searchCatalog({ q, rayon, cursor = 0, limit }) {
    const params = new URLSearchParams({ q: q.trim(), cursor: String(cursor) });
    if (rayon) params.set("rayon", rayon);
    if (limit) params.set("limit", String(limit));
    return merchantApi<CatalogSearchResponse>(`catalog?${params.toString()}`);
  },

  async addFromCatalog(input) {
    return toCatalogListing(await merchantApi<CatalogListingResponse>("products/from-catalog", { method: "POST", body: input }));
  },

  async createProduct(input) {
    return toCatalogListing(await merchantApi<CatalogListingResponse>("products", { method: "POST", body: input }));
  },

  async deleteItem(id) {
    await merchantApi<unknown>(`products/${encodeURIComponent(id)}`, { method: "DELETE" });
  },

  async getAntiGaspiSummary() {
    return merchantApi<MerchantAntiGaspiSummaryDto>("anti-gaspi");
  },

  async sendFlashAlert() {
    return merchantApi<MerchantFlashAlertResponse>("anti-gaspi/alert", { method: "POST" });
  },

  async getItem(id) {
    try {
      return toStockItem(await merchantApi<MerchantStockItemDto>(`products/${encodeURIComponent(id)}`));
    } catch (error) {
      if (error instanceof MerchantApiError && error.status === 404) return null;
      throw error;
    }
  },

  async updateItem(id, patch) {
    const current = await this.getItem(id);
    if (!current) throw new MerchantApiError("Produit introuvable.", 404, "PRODUCT_NOT_FOUND");
    const body = toStockPatch(current, patch);
    return toStockItem(await merchantApi<MerchantStockItemDto>(`products/${encodeURIComponent(id)}`, { method: "PATCH", body }));
  },
};
