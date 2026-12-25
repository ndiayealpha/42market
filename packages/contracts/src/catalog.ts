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
  /** "promo" → promotions on sale (running and in stock), "low-stock" → the limited-stock rail, "new" → listed within the last 14 days, "best" → sold at least once (by units sold). */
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
/** Most shops one `GET /products?shops=` may name — the web sends the nearest ones first. */
export const MAX_SHOPS_PER_PRODUCT_QUERY = 50;
/** Most shops `GET /promotions/figures?shops=` may name. */
export const MAX_SHOPS_PER_FIGURES_QUERY = 200;

/** Comma-separated shop slugs → a list; over `max` is a validation error (400), never a silent cut. */
function shopSlugList(max: number) {
  return z
    .string()
    .optional()
    .transform((value, ctx) => {
      if (!value) return undefined;
      const slugs = value.split(",").filter(Boolean);
      if (slugs.length > max) {
        ctx.addIssue({ code: "custom", message: `${max} épiceries au plus par requête.` });
        return z.NEVER;
      }
      return slugs;
    });
}

export const productSearchQuerySchema = z
  .object({
    q: z.string().trim().max(80).optional(),
    /** Comma-separated product ids (e.g. a user's favorites) — max 100. */
    ids: z
      .string()
      .optional()
      .transform((value) => (value ? value.split(",").filter(Boolean).slice(0, 100) : undefined)),
    /** "promo" → running promotions, "new" → listed within the last 14 days, "best" → sold at least once (most sold first). */
    filter: z.enum(["promo", "new", "best"]).optional(),
    /**
     * Comma-separated shop slugs (e.g. the shops around the visitor); omitted =
     * every listed shop. More than `MAX_SHOPS_PER_PRODUCT_QUERY` is refused
     * (400) rather than silently cut: callers send the nearest ones.
     */
    shops: shopSlugList(MAX_SHOPS_PER_PRODUCT_QUERY),
    limit: z.coerce.number().int().min(1).max(100).default(24),
    /** With `filter=promo`: best discounts first, at most this many products per shop. Without it, the usual order and no per-shop cap. */
    perShop: z.coerce.number().int().min(1).max(100).optional(),
  })
  .refine((query) => query.perShop === undefined || query.filter === "promo", { message: "perShop va avec filter=promo.", path: ["perShop"] });
export type ProductSearchQuery = z.infer<typeof productSearchQuerySchema>;

/** `GET /promotions/by-shop` — the "bons plans" of every listed shop in one response (home + /main/bons-plans), instead of one call per shop. */
export const promotionsByShopQuerySchema = z.object({
  /** Most popular first, at most this many per shop; `totalCount` still counts them all. */
  perShop: z.coerce.number().int().min(1).max(100).default(50),
});
export type PromotionsByShopQuery = z.infer<typeof promotionsByShopQuerySchema>;

export const shopPromotionsSchema = z.object({
  shopSlug: z.string(),
  /** Every running promotion of the shop (can exceed `products.length`). */
  totalCount: z.number().int(),
  /** Best discount among ALL its running promotions (not only the returned ones), rounded percent. */
  maxDiscountPercent: z.number().int(),
  products: z.array(productDtoSchema),
});
export type ShopPromotionsDto = z.infer<typeof shopPromotionsSchema>;

/** Only shops with at least one running promotion, in shop name order. */
export const promotionsByShopSchema = z.object({ shops: z.array(shopPromotionsSchema) });
export type PromotionsByShopDto = z.infer<typeof promotionsByShopSchema>;

/** `GET /promotions/figures` — the two figures the home's promo tiles show, computed in SQL (no product payload). */
export const promotionFiguresQuerySchema = z.object({
  /** Comma-separated shop slugs (the shops around the visitor); omitted = every listed shop. */
  shops: shopSlugList(MAX_SHOPS_PER_FIGURES_QUERY),
});
export type PromotionFiguresQuery = z.infer<typeof promotionFiguresQuerySchema>;

export const promotionFiguresSchema = z.object({
  /** Running promotions, in stock or not. */
  promoCount: z.number().int(),
  /** Best real discount, rounded percent (0 when none). */
  maxDiscountPercent: z.number().int(),
});
export type PromotionFiguresDto = z.infer<typeof promotionFiguresSchema>;
