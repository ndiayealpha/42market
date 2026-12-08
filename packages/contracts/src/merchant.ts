import { z } from "zod";

import { isoTimestampSchema, pageMetaSchema, paginationQuerySchema } from "./common.js";
import { productTagSchema } from "./catalog.js";
import { orderActorSchema } from "./orders.js";
import { paymentStatusSchema } from "./payments.js";
import { openingHoursSchema } from "./shops.js";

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
  /** Coarse listing area ("Bellevue"…), set by the platform on activation — read-only here. */
  neighborhood: z.string().nullable(),
  /** Public counter phone shown on the store page. */
  phone: z.string().nullable(),
  /** The shop's first open day's window (legacy single-window view). Null = no hours set yet. */
  openingHours: z.object({ opensAt: timeSchema, closesAt: timeSchema }).nullable(),
  /** The full per-weekday table the Profil screen edits — a missing day means closed. */
  weeklyHours: openingHoursSchema,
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
    /** Replaces the whole per-weekday table (a missing day = closed). */
    weeklyHours: openingHoursSchema.refine(
      (hours) => Object.values(hours).every((window) => !window || window.open < window.close),
      "L'heure de fermeture doit suivre l'ouverture."
    ),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9][0-9 .]{7,18}[0-9]$/, "Numéro de téléphone invalide.")
      .nullable(),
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
    /** The one editorial badge customers see on the product ("Arrivage", "Frais"…), or null for none. */
    tag: productTagSchema.nullable(),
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
  /** The merchant's own reference or the barcode (EAN) — what the Stocks search matches besides the name. */
  sku: z.string().trim().max(40).nullable().default(null),
});
export type CreateMerchantStockItemRequest = z.infer<typeof createMerchantStockItemSchema>;
export type CreateMerchantStockItemInput = z.input<typeof createMerchantStockItemSchema>;

/** The aisles a product can be filed under (not the "bons plans" pseudo-aisle). */
export const merchantAisleSchema = z.object({
  slug: z.string(),
  label: z.string(),
  /** Products filed under it (active or not) — the Stocks filters' per-aisle counts. */
  productCount: z.number().int(),
});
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
  /** When it was marked ready (its READY event); null before. */
  readyAtIso: isoTimestampSchema.nullable(),
  /** When it was handed over (COMPLETED) or cancelled; null while open. */
  closedAtIso: isoTimestampSchema.nullable(),
  /** First name of the shop member who handed it over; null otherwise. */
  handedOverBy: z.string().nullable(),
  /** The shop's photo of the packed order (optional proof, "/media/…"). */
  packingPhotoUrl: z.string().nullable(),
  packingPhotoAtIso: isoTimestampSchema.nullable(),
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

/** `POST orders/:id/unavailable-items` — marks articles unavailable and tells the customer; the rest of the order goes on. */
export const merchantOrderUnavailableItemsSchema = z.object({
  itemIds: z.array(z.string().min(1)).min(1, "Sélectionnez au moins un article.").max(200),
});
export type MerchantOrderUnavailableItemsRequest = z.infer<typeof merchantOrderUnavailableItemsSchema>;

/**
 * `POST orders/pickup-check` — checks a customer's 6-digit pickup code
 * before the handover (the handover itself still sends it again). With
 * `orderId`, the code is checked for that order; without, it finds the
 * shop's ready order carrying that code.
 */
export const merchantPickupCheckSchema = z.object({
  pin: z.string().trim().regex(/^\d{6}$/, "Le code de retrait comporte 6 chiffres."),
  orderId: z.string().min(1).optional(),
});
export type MerchantPickupCheckRequest = z.infer<typeof merchantPickupCheckSchema>;

/**
 * The Commandes screen's chips: "a-preparer" = to prepare or being prepared,
 * "termine" = closed (collected, refused, cancelled or expired).
 */
export const merchantOrderFilterSchema = z.enum(["toutes", "a-preparer", "pret", "termine"]);
export type MerchantOrderFilterDto = z.infer<typeof merchantOrderFilterSchema>;

/** "Créneau de retrait" of the filters panel: pickup today / tomorrow (Paris days), open orders due within the hour (or late), or any date. */
export const merchantOrderSlotSchema = z.enum(["tous", "aujourdhui", "demain", "urgent"]);
export type MerchantOrderSlotDto = z.infer<typeof merchantOrderSlotSchema>;

/** "Statut de préparation" of the filters panel (any of them): still to prepare, ready with a packing photo, or with an unavailable article / refused by the shop. */
export const merchantOrderStateSchema = z.enum(["a-preparer", "pret-photo", "incident"]);
export type MerchantOrderStateDto = z.infer<typeof merchantOrderStateSchema>;

/** `GET orders?filtre=&q=&creneau=&etat=a,b&cursor=&limit=` — `q` matches the order number or the customer's name. */
export const merchantOrdersQuerySchema = paginationQuerySchema(20).extend({
  filtre: merchantOrderFilterSchema.default("toutes"),
  q: z.string().trim().max(60).optional(),
  creneau: merchantOrderSlotSchema.default("tous"),
  etat: z
    .string()
    .optional()
    .transform((value) => (value ? value.split(",").filter(Boolean) : []))
    .pipe(z.array(merchantOrderStateSchema)),
});
export type MerchantOrdersQuery = z.infer<typeof merchantOrdersQuerySchema>;

export const merchantOrdersPageResponseSchema = pageMetaSchema.extend({
  orders: z.array(merchantOrderDtoSchema),
  /** How many orders each "créneau" would give, for the chip and search in use (state filters not applied). */
  slotCounts: z.object({ tous: z.number().int(), aujourdhui: z.number().int(), demain: z.number().int(), urgent: z.number().int() }),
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

/** Stocks list order: by aisle then name (default), lowest stock first, price, or newest first. */
export const merchantStockSortSchema = z.enum(["rayon", "urgence", "prix-asc", "prix-desc", "recent"]);
export type MerchantStockSortDto = z.infer<typeof merchantStockSortSchema>;

/** `GET products?filtre=&q=&rayon=&tag=&tri=&cursor=&limit=` — `q` matches the name, the SKU or the origin; `rayon` is an aisle slug. */
export const merchantStockQuerySchema = paginationQuerySchema(24).extend({
  filtre: merchantStockFilterSchema.default("actifs"),
  q: z.string().trim().max(60).optional(),
  rayon: z.string().trim().min(1).max(80).optional(),
  tag: productTagSchema.optional(),
  tri: merchantStockSortSchema.default("rayon"),
});
export type MerchantStockQuery = z.infer<typeof merchantStockQuerySchema>;

export const merchantStockPageResponseSchema = pageMetaSchema.extend({
  items: z.array(merchantStockItemDtoSchema),
  /** Every chip's count over the whole catalog (ignoring `q`, `rayon` and `tag`). */
  counts: z.record(merchantStockFilterSchema, z.number().int()),
  /** The Stocks header figures, over the whole catalog. */
  summary: z.object({
    productCount: z.number().int(),
    activeProductCount: z.number().int(),
    /** Aisles holding at least one active product. */
    activeAisleCount: z.number().int(),
    /** Σ price × units on the shelf, active products only (current selling price, euros). */
    stockValue: z.number(),
    /** Active products at or under their low-stock threshold (sold out included): what needs restocking. */
    restockCount: z.number().int(),
  }),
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

// ── Dashboard: top products ─────────────────────────────────────────────────

/** "Top produits — meilleures ventes de la semaine": a rolling window, in days. */
export const MERCHANT_TOP_PRODUCTS_DAYS = 7;

export const merchantTopProductSchema = z.object({
  rank: z.number().int(),
  productId: z.string(),
  name: z.string(),
  packagingLabel: z.string(),
  imageUrl: z.string().nullable(),
  /** Units handed over or being prepared (cancelled orders and missing items excluded). */
  unitsSold: z.number().int(),
});
export type MerchantTopProductDto = z.infer<typeof merchantTopProductSchema>;

/** `GET top-products` — the shop's best sellers over the last `days` days (orders placed since `sinceIso`). */
export const merchantTopProductsResponseSchema = z.object({
  days: z.number().int(),
  sinceIso: isoTimestampSchema,
  products: z.array(merchantTopProductSchema),
});
export type MerchantTopProductsResponse = z.infer<typeof merchantTopProductsResponseSchema>;
