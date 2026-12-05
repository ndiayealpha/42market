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
  /** "promo" → running promotions only, "low-stock" → the limited-stock rail. */
  filter: z.enum(["promo", "low-stock"]).optional(),
});
export type ProductsQuery = z.infer<typeof productsQuerySchema>;

export const productsPageSchema = z.object({
  products: z.array(productDtoSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  totalCount: z.number().int(),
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
  filter: z.enum(["promo", "new"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});
export type ProductSearchQuery = z.infer<typeof productSearchQuerySchema>;
