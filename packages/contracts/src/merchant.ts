import { z } from "zod";

import { isoTimestampSchema, pageMetaSchema, paginationQuerySchema } from "./common.js";
import { productTagSchema } from "./catalog.js";
import { orderActorSchema } from "./orders.js";
import { paymentStatusSchema } from "./payments.js";

export const shopMemberRoleSchema = z.enum(["OWNER", "MANAGER", "MEMBER"]);
export type ShopMemberRoleDto = z.infer<typeof shopMemberRoleSchema>;

export const shopStatusSchema = z.enum(["PENDING", "ACTIVE", "SUSPENDED"]);

/** One shop the signed-in user belongs to — drives the "Espace épicier" switcher. */
export const myShopSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  status: shopStatusSchema,
  role: shopMemberRoleSchema,
  imageUrl: z.string().nullable(),
});
export type MyShopDto = z.infer<typeof myShopSchema>;

// ── Profile ──────────────────────────────────────────────────────────────────

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const merchantProfileDtoSchema = z.object({
  shopId: z.string(),
  shopSlug: z.string(),
  status: shopStatusSchema,
  role: shopMemberRoleSchema,
  /** The signed-in member's own first name ("Bonjour Amadou"). */
  ownerFirstName: z.string(),
  storeName: z.string(),
  slogan: z.string().nullable(),
  address: z.object({ street: z.string().nullable(), city: z.string(), postalCode: z.string().nullable(), country: z.string() }),
  /** The shop's daily window (the profile screen edits one window for every open day). Null = no hours set yet. */
  openingHours: z.object({ opensAt: timeSchema, closesAt: timeSchema }).nullable(),
  coverPhotoUrl: z.string().nullable(),
  galleryPhotoUrls: z.array(z.string()),
});
export type MerchantProfileDto = z.infer<typeof merchantProfileDtoSchema>;

const imageUrlSchema = z.string().trim().max(500).refine((value) => value.startsWith("/") || /^https:\/\//.test(value), "URL d'image invalide.");

export const updateMerchantProfileSchema = z
  .object({
    storeName: z.string().trim().min(2).max(80),
    slogan: z.string().trim().max(160).nullable(),
    address: z.object({
      street: z.string().trim().min(3).max(120).nullable().optional(),
      city: z.string().trim().min(2).max(80),
      postalCode: z.string().trim().regex(/^\d{5}$/),
    }),
    openingHours: z
      .object({ opensAt: timeSchema, closesAt: timeSchema })
      .refine((hours) => hours.opensAt < hours.closesAt, "L'heure de fermeture doit suivre l'ouverture."),
    coverPhotoUrl: imageUrlSchema.nullable(),
    galleryPhotoUrls: z.array(imageUrlSchema).max(12),
  })
  .partial();
export type UpdateMerchantProfileRequest = z.infer<typeof updateMerchantProfileSchema>;

// ── Stock ────────────────────────────────────────────────────────────────────

export const merchantStockItemDtoSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  imageUrl: z.string().nullable(),
  aisleSlug: z.string(),
  aisleLabel: z.string(),
  origin: z.string().nullable(),
  description: z.string(),
  sku: z.string().nullable(),
  packagingLabel: z.string(),
  price: z.number(),
  compareAtPrice: z.number().nullable(),
  tag: productTagSchema.nullable(),
  isActive: z.boolean(),
  stockQuantity: z.number().int(),
  stockUnit: z.string(),
  lowStockThreshold: z.number().int(),
  /** Units already promised to open (preparing/ready) orders. */
  allocatedQuantity: z.number().int(),
  expiresAtIso: isoTimestampSchema.nullable(),
  promoStartsAtIso: isoTimestampSchema.nullable(),
  promoEndsAtIso: isoTimestampSchema.nullable(),
  createdAtIso: isoTimestampSchema,
  // Derived (computed by the API, never stored):
  status: z.enum(["active", "low-stock", "out-of-stock"]),
  isPromo: z.boolean(),
  isShortDated: z.boolean(),
  isNew: z.boolean(),
});
export type MerchantStockItemDto = z.infer<typeof merchantStockItemDtoSchema>;

const priceSchema = z.number().min(0).max(10_000);

export const updateMerchantStockItemSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(2000),
    packagingLabel: z.string().trim().min(1).max(80),
    price: priceSchema,
    compareAtPrice: priceSchema.nullable(),
    isActive: z.boolean(),
    stockQuantity: z.number().int().min(0).max(100_000),
    lowStockThreshold: z.number().int().min(0).max(10_000),
    expiresAtIso: z.iso.datetime().nullable(),
    promoStartsAtIso: z.iso.datetime().nullable(),
    promoEndsAtIso: z.iso.datetime().nullable(),
    /** From `POST …/images` (or null to remove the photo). */
    imageUrl: imageUrlSchema.nullable(),
  })
  .partial()
  .refine((patch) => patch.compareAtPrice == null || patch.price == null || patch.compareAtPrice > patch.price, {
    message: "Le prix barré doit être supérieur au prix de vente.",
    path: ["compareAtPrice"],
  });
export type UpdateMerchantStockItemRequest = z.infer<typeof updateMerchantStockItemSchema>;

export const createMerchantStockItemSchema = z.object({
  name: z.string().trim().min(2).max(120),
  aisleSlug: z.string().min(1),
  packagingLabel: z.string().trim().min(1).max(80),
  price: priceSchema,
  stockQuantity: z.number().int().min(0).max(100_000),
  stockUnit: z.string().trim().min(1).max(30).default("pièces"),
  description: z.string().trim().max(2000).default(""),
  origin: z.string().trim().max(80).nullable().default(null),
  imageUrl: imageUrlSchema.nullable().default(null),
});
export type CreateMerchantStockItemRequest = z.infer<typeof createMerchantStockItemSchema>;
export type CreateMerchantStockItemInput = z.input<typeof createMerchantStockItemSchema>;

/** The aisles a product can be filed under (not the "bons plans" pseudo-aisle). */
export const merchantAisleSchema = z.object({ slug: z.string(), label: z.string() });
export type MerchantAisleDto = z.infer<typeof merchantAisleSchema>;

// ── Orders ───────────────────────────────────────────────────────────────────

/** The merchant back-office's own vocabulary (apps/web's merchant `OrderStatus`). */
export const merchantOrderStatusSchema = z.enum(["a-preparer", "en-preparation", "pret", "termine", "refuse"]);
export type MerchantOrderStatusDto = z.infer<typeof merchantOrderStatusSchema>;

export const refusalReasonIdSchema = z.enum(["produits-manquants", "rupture-stock", "boutique-fermee"]);

export const merchantOrderItemDtoSchema = z.object({
  id: z.string(),
  productId: z.string().nullable(),
  name: z.string(),
  imageUrl: z.string().nullable(),
  quantity: z.number().int(),
  unitLabel: z.string(),
  unitPrice: z.number(),
  isAvailable: z.boolean(),
  isPacked: z.boolean(),
});

export const merchantOrderDtoSchema = z.object({
  id: z.string(),
  number: z.string(),
  customerName: z.string(),
  status: merchantOrderStatusSchema,
  isUrgent: z.boolean(),
  pickupAtIso: isoTimestampSchema,
  receivedAtIso: isoTimestampSchema,
  note: z.string().nullable(),
  items: z.array(merchantOrderItemDtoSchema),
  refusalReasonId: refusalReasonIdSchema.nullable(),
  /** Status "refuse" covers every cancellation — this says whose (the shop, the customer, or expiry). */
  cancelledBy: orderActorSchema.nullable(),
  /** ONLINE = card authorized at checkout, charged at handover for the available items. */
  paymentMethod: z.enum(["ONLINE", "ONSITE"]),
  paymentStatus: paymentStatusSchema,
});
export type MerchantOrderDto = z.infer<typeof merchantOrderDtoSchema>;

/** Only real transitions are accepted (apps/api checks them against the order's current status). */
export const updateMerchantOrderSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("en-preparation") }),
  z.object({ status: z.literal("pret") }),
  /** Handing the order over requires the customer's 6-digit pickup code. */
  z.object({ status: z.literal("termine"), pin: z.string().trim().regex(/^\d{6}$/, "Le code de retrait comporte 6 chiffres.") }),
  z.object({ status: z.literal("refuse"), refusalReasonId: refusalReasonIdSchema }),
]);
export type UpdateMerchantOrderRequest = z.infer<typeof updateMerchantOrderSchema>;

export const updateMerchantOrderItemSchema = z
  .object({ isAvailable: z.boolean(), isPacked: z.boolean() })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, "Rien à mettre à jour.");
export type UpdateMerchantOrderItemRequest = z.infer<typeof updateMerchantOrderItemSchema>;

/**
 * The Commandes screen's chips: "a-preparer" = to prepare or being prepared,
 * "termine" = closed (collected, refused, cancelled or expired).
 */
export const merchantOrderFilterSchema = z.enum(["toutes", "a-preparer", "pret", "termine"]);
export type MerchantOrderFilterDto = z.infer<typeof merchantOrderFilterSchema>;

/** `GET orders?filtre=&q=&cursor=&limit=` — `q` matches the order number or the customer's name. */
export const merchantOrdersQuerySchema = paginationQuerySchema(20).extend({
  filtre: merchantOrderFilterSchema.default("toutes"),
  q: z.string().trim().max(60).optional(),
});
export type MerchantOrdersQuery = z.infer<typeof merchantOrdersQuerySchema>;

export const merchantOrdersPageResponseSchema = pageMetaSchema.extend({
  orders: z.array(merchantOrderDtoSchema),
});
export type MerchantOrdersPageResponse = z.infer<typeof merchantOrdersPageResponseSchema>;

// ── Dashboard stats ─────────────────────────────────────────────────────────

/**
 * `GET stats` — computed by the API over every order of the shop (the
 * screens only ever load one page of them). Revenue = what customers paid
 * for orders collected that Paris calendar day (unavailable items excluded).
 */
export const merchantStatsResponseSchema = z.object({
  orderCounts: z.object({
    toutes: z.number().int(),
    "a-preparer": z.number().int(),
    pret: z.number().int(),
    termine: z.number().int(),
  }),
  revenue: z.object({
    today: z.number(),
    completedToday: z.number().int(),
    averageBasket: z.number(),
    yesterday: z.number(),
    /** vs yesterday; null when yesterday had no revenue (no divide-by-zero figure). */
    changePercent: z.number().int().nullable(),
  }),
  lowStockCount: z.number().int(),
});
export type MerchantStatsResponse = z.infer<typeof merchantStatsResponseSchema>;

// ── Live activity ───────────────────────────────────────────────────────────

/** What the back-office alerts on while it is open: a new order, or one the customer cancelled. */
export const merchantActivityTypeSchema = z.enum(["NEW_ORDER", "CANCELLED_BY_CUSTOMER"]);
export type MerchantActivityTypeDto = z.infer<typeof merchantActivityTypeSchema>;

export const merchantActivityEventSchema = z.object({
  id: z.string(),
  type: merchantActivityTypeSchema,
  orderId: z.string(),
  orderNumber: z.string(),
  customerName: z.string(),
  isExpress: z.boolean(),
  atIso: isoTimestampSchema,
});
export type MerchantActivityEventDto = z.infer<typeof merchantActivityEventSchema>;

/** `GET activity?since=` — oldest first; pass `untilIso` back as the next `since` (the server's clock, not the browser's). Without `since`, no events: the screen already shows the current state. */
export const merchantActivityQuerySchema = z.object({ since: isoTimestampSchema.optional() });

export const merchantActivityResponseSchema = z.object({
  events: z.array(merchantActivityEventSchema),
  untilIso: isoTimestampSchema,
});
export type MerchantActivityResponse = z.infer<typeof merchantActivityResponseSchema>;

// ── Stock list (paged) ──────────────────────────────────────────────────────

/** The Stocks screen's chips — same predicates as each item's `status`/`isPromo`/`isShortDated`/`isNew`. */
export const merchantStockFilterSchema = z.enum(["actifs", "stock-bas", "rupture", "promo", "date-courte", "nouveautes"]);
export type MerchantStockFilterDto = z.infer<typeof merchantStockFilterSchema>;

/** `GET products?filtre=&q=&cursor=&limit=` — by aisle then name; `q` matches the name or the SKU. */
export const merchantStockQuerySchema = paginationQuerySchema(24).extend({
  filtre: merchantStockFilterSchema.default("actifs"),
  q: z.string().trim().max(60).optional(),
});
export type MerchantStockQuery = z.infer<typeof merchantStockQuerySchema>;

export const merchantStockPageResponseSchema = pageMetaSchema.extend({
  items: z.array(merchantStockItemDtoSchema),
  /** Every chip's count over the whole catalog (ignoring `q`). */
  counts: z.record(merchantStockFilterSchema, z.number().int()),
});
export type MerchantStockPageResponse = z.infer<typeof merchantStockPageResponseSchema>;

// ── Anti-gaspi (Stocks › Date courte) ───────────────────────────────────────

/**
 * `GET anti-gaspi` — over the whole catalog. `potentialRevenue` = what the
 * short-dated units still on the shelf bring in if sold at their current
 * price (instead of being thrown away). `followerCount` = customers who
 * saved the shop as a favorite: who a flash-sale alert reaches.
 */
export const merchantAntiGaspiSummarySchema = z.object({
  shortDatedCount: z.number().int(),
  potentialRevenue: z.number(),
  /** Short-dated products currently on promotion. */
  onSaleCount: z.number().int(),
  followerCount: z.number().int(),
  /** Last flash-sale alert sent to followers; one per 24 h. */
  lastAlertAtIso: isoTimestampSchema.nullable(),
  nextAlertAtIso: isoTimestampSchema.nullable(),
});
export type MerchantAntiGaspiSummaryDto = z.infer<typeof merchantAntiGaspiSummarySchema>;

/** `POST anti-gaspi/alert` — how many customers were notified. */
export const merchantFlashAlertResponseSchema = z.object({ notifiedCount: z.number().int(), summary: merchantAntiGaspiSummarySchema });
export type MerchantFlashAlertResponse = z.infer<typeof merchantFlashAlertResponseSchema>;
