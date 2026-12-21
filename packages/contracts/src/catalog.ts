import { z } from "zod";

import { isoTimestampSchema } from "./common.js";

/** apps/web's `EditorialTag` vocabulary (lowercase, hyphenated). */
export const productTagSchema = z.enum(["frais", "mur-a-point", "fort", "arrivage", "en-cas", "top-vente", "parfume-doux", "artisanal"]);
export type ProductTagDto = z.infer<typeof productTagSchema>;

/** One product as the customer catalog shows it — stock internals are reduced to `isOutOfStock`. */
export const productDtoSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  packagingLabel: z.string(),
  price: z.number(),
  /** Only while a promotion is running (see apps/api's `isPromoRunning`). */
  compareAtPrice: z.number().nullable(),
  /** End of the running promotion, if it has one (a "vente flash" ends within 24h). */
  promoEndsAtIso: isoTimestampSchema.nullable(),
  /** Best-before within 3 days — the anti-gaspi lens. */
  isShortDated: z.boolean(),
  imageUrl: z.string().nullable(),
  /** The shop's extra photos, shown after `imageUrl` on the product page (in order). */
  galleryImageUrls: z.array(z.string()),
  tag: productTagSchema.nullable(),
  origin: z.string().nullable(),
  aisleSlug: z.string(),
  aisleLabel: z.string(),
  isOutOfStock: z.boolean(),
  /** In stock but at or under the shop's alert threshold — the store page's "stock limité" rail. */
  isLowStock: z.boolean(),
  stockQuantity: z.number().int(),
  isNew: z.boolean(),
  storeSlug: z.string(),
  storeName: z.string(),
});
export type ProductDto = z.infer<typeof productDtoSchema>;

export const productSortSchema = z.enum(["populaires", "nouveautes"]);

export const productsQuerySchema = z.object({
  /** Aisle slug; omitted = the whole catalog. */
  rayon: z.string().optional(),
  sort: productSortSchema.default("populaires"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(24),
  /** "promo" → running promotions only, "low-stock" → the limited-stock rail, "new" → listed within the last 14 days, "best" → sold at least once (by units sold). */
  filter: z.enum(["promo", "low-stock", "new", "best"]).optional(),
  /** With `filter=promo`: "flash" → ends within 24h, "anti-gaspi" → best-before within 3 days. */
  promoKind: z.enum(["flash", "anti-gaspi"]).optional(),
  /** Text search within the shop (name, description). */
  q: z.string().trim().max(80).optional(),
  /** Sub-aisle — the reference sheet's `subcategory`, only meaningful with `rayon`. */
  sous: z.string().trim().max(80).optional(),
  /** "true" → products in stock only. */
  inStock: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
  /** Euros, inclusive lower bound. */
  minPrice: z.coerce.number().min(0).optional(),
  /** Euros, exclusive upper bound. */
  maxPrice: z.coerce.number().min(0).optional(),
  /** Comma-separated origins ("Sénégal,Côte d'Ivoire") — max 20. */
  origins: z
    .string()
    .optional()
    .transform((value) => (value ? value.split(",").map((origin) => origin.trim()).filter(Boolean).slice(0, 20) : undefined)),
});
export type ProductsQuery = z.infer<typeof productsQuerySchema>;

export const productsPageSchema = z.object({
  products: z.array(productDtoSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  totalCount: z.number().int(),
  /** Distinct origins of the shop's listed products in this aisle (ignoring the other filters) — the filter rail's choices. */
  origins: z.array(z.string()).optional(),
});
export type ProductsPageDto = z.infer<typeof productsPageSchema>;

/** Cross-shop product search / listings (`GET /products`). */
export const productSearchQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  /** Comma-separated product ids (e.g. a user's favorites) — max 100. */
  ids: z
    .string()
    .optional()
    .transform((value) => (value ? value.split(",").filter(Boolean).slice(0, 100) : undefined)),
  /** "promo" → running promotions, "new" → listed within the last 14 days, "best" → sold at least once (most sold first). */
  filter: z.enum(["promo", "new", "best"]).optional(),
  /** Comma-separated shop slugs (e.g. the shops around the visitor) — max 50; omitted = every listed shop. */
  shops: z
    .string()
    .optional()
    .transform((value) => (value ? value.split(",").filter(Boolean).slice(0, 50) : undefined)),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});
export type ProductSearchQuery = z.infer<typeof productSearchQuerySchema>;
