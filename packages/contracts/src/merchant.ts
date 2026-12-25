import { z } from "zod";

import { isoTimestampSchema, pageMetaSchema, paginationQuerySchema } from "./common.js";
import { productTagSchema } from "./catalog.js";
import { orderActorSchema } from "./orders.js";
import { paymentStatusSchema } from "./payments.js";
import { merchantServiceSchema, openingHoursSchema } from "./shops.js";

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
  /** In-store services shown on the listing cards ("Relais Colis"…). */
  services: z.array(merchantServiceSchema),
  /** A move to another postal code waiting for the platform team — `address` stays the current one until it is approved. */
  pendingAddressChange: z
    .object({ street: z.string().nullable(), postalCode: z.string(), city: z.string(), requestedAtIso: z.string() })
    .nullable(),
});
export type MerchantProfileDto = z.infer<typeof merchantProfileDtoSchema>;

/**
 * What a profile save did with the address:
 * - `unchanged`: same address as before (nothing to do);
 * - `located`: same postal code, applied and placed on the map again;
 * - `not-located`: same postal code, applied, but the address couldn't be placed — the map keeps the former position;
 * - `pending-review`: another postal code — sent to the platform team, the current address stays until approved;
 * - `saved`: a shop not approved yet — saved as is, placed on the map when the team approves it.
 */
export const addressUpdateOutcomeSchema = z.enum(["unchanged", "located", "not-located", "pending-review", "saved"]);
export type AddressUpdateOutcome = z.infer<typeof addressUpdateOutcomeSchema>;

export const updateMerchantProfileResponseSchema = merchantProfileDtoSchema.extend({ addressUpdate: addressUpdateOutcomeSchema });
export type UpdateMerchantProfileResponse = z.infer<typeof updateMerchantProfileResponseSchema>;

/** Extra photos a listing can have besides its main one (8 photos in all). */
export const PRODUCT_GALLERY_MAX = 7;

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
    services: z.array(merchantServiceSchema).max(5),
  })
  .partial();
export type UpdateMerchantProfileRequest = z.infer<typeof updateMerchantProfileSchema>;

// ── Stock ────────────────────────────────────────────────────────────────────

export const merchantStockItemDtoSchema = z.object({
  id: z.string(),
  slug: z.string(),
  /** The global reference sheet this listing points at; null = a legacy listing whose sheet fields the shop still edits itself. */
  catalogProductId: z.string().nullable(),
  /** The sheet's 42 Markets reference ("42M-…"), brand and barcode, when linked. */
  reference: z.string().nullable(),
  brand: z.string().nullable(),
  gtin: z.string().nullable(),
  name: z.string(),
  imageUrl: z.string().nullable(),
  /** The shop's extra photos, after `imageUrl`. */
  galleryImageUrls: z.array(z.string()),
  aisleSlug: z.string(),
  aisleLabel: z.string(),
  origin: z.string().nullable(),
  description: z.string(),
  sku: z.string().nullable(),
  packagingLabel: z.string(),
  price: z.number(),
  /** `price` in integer cents. */
  priceCents: z.number().int(),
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

/** Euros with at most 2 decimals (the app's stored convention). */
const priceSchema = z
  .number()
  .min(0)
  .max(10_000)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, "Au plus 2 décimales.");
/** A selling price in integer cents: 0,01 € to 10 000 €. */
export const priceCentsSchema = z.number().int("Montant en centimes entiers.").min(1, "Le prix doit être supérieur à 0.").max(1_000_000, "Prix trop élevé.");

/** A promotion deeper than this is refused (a typo guard: 90 % off is already a clearance). */
export const MAX_PROMO_DISCOUNT_PERCENT = 90;
/** From this discount on, the merchant UI asks for a second look — a warning, never a refusal. */
export const PROMO_DISCOUNT_WARNING_PERCENT = 70;
export const PROMO_DISCOUNT_MESSAGE = `La remise ne peut pas dépasser ${MAX_PROMO_DISCOUNT_PERCENT} % du prix barré.`;
export const PROMO_WINDOW_MESSAGE = "La fin de la promotion doit être postérieure à son début.";

/**
 * Integer cents on both sides (no float drift). Half a cent of slack: a price
 * computed as "90 % off" and rounded to the cent (3,33 € → 0,33 €) still passes.
 */
export function exceedsMaxPromoDiscount(priceCents: number, compareAtPriceCents: number): boolean {
  return (priceCents * 2 + 1) * 100 < compareAtPriceCents * (100 - MAX_PROMO_DISCOUNT_PERCENT) * 2;
}

export const updateMerchantStockItemSchema = z
  .object({
    /** Sheet fields (name, description, packagingLabel, imageUrl): refused on a listing linked to the global catalog. */
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(2000),
    packagingLabel: z.string().trim().min(1).max(80),
    price: priceSchema,
    /** The selling price in cents — takes precedence over `price`. */
    priceCents: priceCentsSchema,
    compareAtPrice: priceSchema.nullable(),
    isActive: z.boolean(),
    stockQuantity: z.number().int().min(0).max(100_000),
    lowStockThreshold: z.number().int().min(0).max(10_000),
    expiresAtIso: z.iso.datetime().nullable(),
    promoStartsAtIso: z.iso.datetime().nullable(),
    promoEndsAtIso: z.iso.datetime().nullable(),
    /** From `POST …/images` (or null to remove the photo). */
    imageUrl: imageUrlSchema.nullable(),
    /** The shop's extra photos, in display order — a listing field, so allowed on a listing linked to the global catalog too. */
    galleryImageUrls: z.array(imageUrlSchema).max(PRODUCT_GALLERY_MAX, `${PRODUCT_GALLERY_MAX} photos supplémentaires au maximum.`),
    /** The one editorial badge customers see on the product ("Arrivage", "Frais"…), or null for none. */
    tag: productTagSchema.nullable(),
  })
  .partial()
  .refine(
    (patch) => {
      const priceCents = patch.priceCents ?? (patch.price != null ? Math.round(patch.price * 100) : null);
      return patch.compareAtPrice == null || priceCents == null || Math.round(patch.compareAtPrice * 100) > priceCents;
    },
    {
      message: "Le prix barré doit être supérieur au prix de vente.",
      path: ["compareAtPrice"],
    }
  )
  // The API re-checks all three against the stored product when the patch only carries one side.
  .refine(
    (patch) => {
      const priceCents = patch.priceCents ?? (patch.price != null ? Math.round(patch.price * 100) : null);
      return patch.compareAtPrice == null || priceCents == null || !exceedsMaxPromoDiscount(priceCents, Math.round(patch.compareAtPrice * 100));
    },
    { message: PROMO_DISCOUNT_MESSAGE, path: ["compareAtPrice"] }
  )
  .refine((patch) => !patch.promoStartsAtIso || !patch.promoEndsAtIso || Date.parse(patch.promoEndsAtIso) > Date.parse(patch.promoStartsAtIso), {
    message: PROMO_WINDOW_MESSAGE,
    path: ["promoEndsAtIso"],
  });
export type UpdateMerchantStockItemRequest = z.infer<typeof updateMerchantStockItemSchema>;

// ── Global catalog (Stocks › Ajouter des produits) ──────────────────────────

/** The aisles a reference sheet can be filed under: `CATALOG_AISLES` (kept in the same order). */
export const catalogCategorySlugSchema = z.enum([
  "fruits",
  "epices",
  "feculents",
  "viandes",
  "epicerie-fine",
  "boissons",
  "legumes",
  "assaisonnements",
  "conserves",
  "produits-laitiers",
  "poissons-fruits-de-mer",
  "surgeles",
  "snacks-confiseries",
  "pains-patisseries",
  "aides-culinaires",
  "non-alimentaire",
  "beaute-bien-etre",
]);
export type CatalogCategorySlug = z.infer<typeof catalogCategorySlugSchema>;

/** A global reference sheet, plus this shop's listing of it if it already has one. */
export const catalogProductDtoSchema = z.object({
  id: z.string(),
  reference: z.string(),
  gtin: z.string().nullable(),
  name: z.string(),
  brand: z.string().nullable(),
  categorySlug: z.string(),
  categoryLabel: z.string(),
  subcategory: z.string().nullable(),
  description: z.string(),
  imageUrl: z.string().nullable(),
  packagingLabel: z.string(),
  stockUnit: z.string(),
  origin: z.string().nullable(),
  /** Set when the shop already sells it — the result shows "Déjà dans votre catalogue". */
  inShop: z
    .object({
      productId: z.string(),
      priceCents: z.number().int(),
      stockQuantity: z.number().int(),
      isActive: z.boolean(),
    })
    .nullable(),
});
export type CatalogProductDto = z.infer<typeof catalogProductDtoSchema>;

/** `GET catalog?q=&rayon=&cursor=&limit=` — `q` matches the name, brand, barcode or 42M reference, accents and case ignored. */
export const catalogSearchQuerySchema = paginationQuerySchema(20).extend({
  q: z.string().trim().max(80).default(""),
  rayon: catalogCategorySlugSchema.optional(),
});
export type CatalogSearchQuery = z.infer<typeof catalogSearchQuerySchema>;

export const catalogSearchResponseSchema = pageMetaSchema.extend({
  items: z.array(catalogProductDtoSchema),
});
export type CatalogSearchResponse = z.infer<typeof catalogSearchResponseSchema>;

const stockQuantitySchema = z.number().int("Quantité entière.").min(0, "Le stock ne peut pas être négatif.").max(100_000);

/** `POST products/from-catalog` — the shop's own terms for an existing sheet. Without stock the product is listed as sold out. */
export const addCatalogProductSchema = z.object({
  catalogProductId: z.string().min(1).max(64),
  priceCents: priceCentsSchema,
  stockQuantity: stockQuantitySchema.default(0),
  isActive: z.boolean().default(true),
});
export type AddCatalogProductRequest = z.infer<typeof addCatalogProductSchema>;
export type AddCatalogProductInput = z.input<typeof addCatalogProductSchema>;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .default(null)
    .transform((value) => (value ? value : null));

/**
 * `POST products` — "Produit introuvable ? Ajouter un nouveau produit": the
 * reference sheet (reused if the barcode, or the same name + brand +
 * packaging, already exists) and this shop's listing, in one transaction.
 */
export const createCatalogProductSchema = z.object({
  name: z.string().trim().min(2, "Au moins 2 caractères.").max(120),
  brand: optionalText(80),
  categorySlug: catalogCategorySlugSchema,
  subcategory: optionalText(80),
  description: z.string().trim().max(2000).default(""),
  imageUrl: imageUrlSchema.nullable().default(null),
  /** Extra photos, kept on this shop's listing (not on the shared sheet). */
  galleryImageUrls: z.array(imageUrlSchema).max(PRODUCT_GALLERY_MAX, `${PRODUCT_GALLERY_MAX} photos supplémentaires au maximum.`).default([]),
  /** EAN-8/12/13/14 — spaces and dashes allowed, check digit verified by apps/api. */
  gtin: optionalText(20),
  packagingLabel: z.string().trim().min(1, "Indiquez le conditionnement.").max(80),
  stockUnit: z.string().trim().min(1).max(30).default("pièces"),
  origin: optionalText(80),
  /** The shop's own internal reference (stays on its listing, not on the shared sheet). */
  sku: optionalText(40),
  priceCents: priceCentsSchema,
  stockQuantity: stockQuantitySchema.default(0),
  isActive: z.boolean().default(true),
});
export type CreateCatalogProductRequest = z.infer<typeof createCatalogProductSchema>;
export type CreateCatalogProductInput = z.input<typeof createCatalogProductSchema>;

export const catalogListingResponseSchema = z.object({
  product: merchantStockItemDtoSchema,
  catalogProduct: catalogProductDtoSchema,
  /** The sheet already existed (same barcode, or same name + brand + packaging) and was reused instead of duplicated. */
  reusedExisting: z.boolean(),
});
export type CatalogListingResponse = z.infer<typeof catalogListingResponseSchema>;

/** The aisles a product can be filed under (not the "bons plans" pseudo-aisle). */
export const merchantAisleSchema = z.object({
  slug: z.string(),
  label: z.string(),
  /** Products filed under it (active or not) — the Stocks filters' per-aisle counts. */
  productCount: z.number().int(),
});
export type MerchantAisleDto = z.infer<typeof merchantAisleSchema>;

// ── Orders ───────────────────────────────────────────────────────────────────

/**
 * The merchant back-office's own vocabulary (apps/web's merchant `OrderStatus`).
 * "a-accepter": new, waiting for the shop to accept it (before its deadline);
 * "a-preparer": accepted, preparation not started yet.
 */
export const merchantOrderStatusSchema = z.enum(["a-accepter", "a-preparer", "en-preparation", "pret", "termine", "refuse"]);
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
  /** Status "a-accepter" only: past this instant the order is cancelled if nobody accepted it. */
  acceptanceDeadlineIso: isoTimestampSchema.nullable(),
  /** Status "refuse" with cancelledBy SYSTEM: cancelled because nobody accepted it in time (not an uncollected order). */
  acceptanceExpired: z.boolean(),
});
export type MerchantOrderDto = z.infer<typeof merchantOrderDtoSchema>;

/** Only real transitions are accepted (apps/api checks them against the order's current status). */
export const updateMerchantOrderSchema = z.discriminatedUnion("status", [
  /** Accepting a new order ("a-accepter" → "a-preparer"). Starting it, or marking it ready, accepts it too. */
  z.object({ status: z.literal("a-preparer") }),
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
export const merchantOrderStateSchema = z.enum(["a-accepter", "a-preparer", "pret-photo", "incident"]);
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
  /** New orders waiting for the shop to accept them (part of "a-preparer"). */
  toAcceptCount: z.number().int(),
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
/** ACCEPTANCE_EXPIRED: nobody accepted the order in time, the system cancelled it. */
export const merchantActivityTypeSchema = z.enum(["NEW_ORDER", "CANCELLED_BY_CUSTOMER", "ACCEPTANCE_EXPIRED"]);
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

/** "Envoyer une alerte test": what reached the member who asked (their own e-mail and browsers only). */
export const merchantAlertTestResultSchema = z.object({
  email: z.string(),
  emailSent: z.boolean(),
  /** This member's browsers subscribed to notifications (0 when they turned them off). */
  pushDevices: z.number().int().nonnegative(),
  pushDelivered: z.number().int().nonnegative(),
});
export type MerchantAlertTestResult = z.infer<typeof merchantAlertTestResultSchema>;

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
