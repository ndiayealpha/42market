import { z } from "zod";

import { isoTimestampSchema } from "./common.js";
import { zoneRefSchema } from "./zones.js";

export const weekdaySchema = z.enum(["mon", "tue", "wed", "thu", "fri", "sat", "sun"]);
export type WeekdayDto = z.infer<typeof weekdaySchema>;

const timeOfDaySchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

/** Shape of the `shops.opening_hours` JSON column — a missing day means closed. */
export const openingHoursSchema = z.object({
  mon: z.object({ open: timeOfDaySchema, close: timeOfDaySchema }).optional(),
  tue: z.object({ open: timeOfDaySchema, close: timeOfDaySchema }).optional(),
  wed: z.object({ open: timeOfDaySchema, close: timeOfDaySchema }).optional(),
  thu: z.object({ open: timeOfDaySchema, close: timeOfDaySchema }).optional(),
  fri: z.object({ open: timeOfDaySchema, close: timeOfDaySchema }).optional(),
  sat: z.object({ open: timeOfDaySchema, close: timeOfDaySchema }).optional(),
  sun: z.object({ open: timeOfDaySchema, close: timeOfDaySchema }).optional(),
});
export type OpeningHoursDto = z.infer<typeof openingHoursSchema>;

/** In-store services a shop offers — declared at application, then edited in Profil épicerie. */
export const merchantServiceSchema = z.enum(["transfert-argent", "point-relais-colis", "envoi-colis", "boucherie-halal", "cosmetiques"]);
export type MerchantServiceDto = z.infer<typeof merchantServiceSchema>;

export const badgeToneSchema = z.enum(["pink", "gold", "cream", "orange", "wine", "danger", "success"]);
export type BadgeToneDto = z.infer<typeof badgeToneSchema>;

/** One card of the "Toutes les épiceries" listing. */
export const shopSummarySchema = z.object({
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  image: z.object({ url: z.string().nullable(), fit: z.enum(["cover", "contain"]) }),
  /** Average of PUBLISHED reviews (1 decimal); 0 with reviewCount 0 = no review yet. */
  rating: z.number(),
  reviewCount: z.number().int(),
  /** Express pickup: ready this many minutes after ordering, while the shop is open (PICKUP_RULES.expressReadyMinutes). */
  pickupMinutes: z.number().int(),
  city: z.string(),
  neighborhood: z.string().nullable(),
  coordinates: z.object({ latitude: z.number(), longitude: z.number() }),
  /** The shop's zone (null until the team or its geolocation places it). */
  zone: zoneRefSchema.nullable(),
  /** Straight-line distance from the center of the shop's zone (null without a zone) — a fallback for sorting/filtering only; never shown as "de chez vous" (the web computes that from the visitor's own position). */
  distanceMeters: z.number().int().nullable(),
  openingHours: openingHoursSchema,
  promo: z.object({ label: z.string(), icon: z.string().nullable(), tone: badgeToneSchema }).nullable(),
  /** False while the shop paused new orders: still listed, with a notice, and checkout refuses. */
  acceptsOrders: z.boolean(),
  /** In-store services (Relais Colis, Transfert d'argent…), as the shop declared them. */
  services: z.array(merchantServiceSchema),
  /** Distinct origins of the shop's products on sale ("Côte d'Ivoire", "Sénégal"…), most frequent first. */
  origins: z.array(z.string()),
});
export type ShopSummaryDto = z.infer<typeof shopSummarySchema>;

/** The fiche boutique — summary plus the public contact block. */
export const shopDetailSchema = shopSummarySchema.extend({
  isIndependent: z.boolean(),
  phone: z.string().nullable(),
  address: z.object({ street: z.string(), postalCode: z.string().nullable(), city: z.string() }).nullable(),
});
export type ShopDetailDto = z.infer<typeof shopDetailSchema>;

export const shopCategorySchema = z.object({
  slug: z.string(),
  label: z.string(),
  hint: z.string(),
  promoSectionTitle: z.string().nullable(),
  variant: z.enum(["default", "deals"]),
  imageUrl: z.string().nullable(),
  /** Distinct sub-aisles of the aisle's listed products (their reference sheet's `subcategory`), A→Z. */
  subcategories: z.array(z.string()).optional(),
});
export type ShopCategoryDto = z.infer<typeof shopCategorySchema>;

export const merchantSpecialtySchema = z.enum([
  "afrique-ouest",
  "afrique-centrale",
  "maghreb-epices",
  "antilles-caraibes",
  "ocean-indien",
  "asie-exotique",
]);

/**
 * A SIRET's own check digit: Luhn over its 14 digits — except La Poste's
 * establishments (SIREN 356000000), whose digits must sum to a multiple of 5.
 */
export function isValidSiret(value: string): boolean {
  if (!/^\d{14}$/.test(value)) return false;
  const digits = [...value].map(Number);
  if (value.startsWith("356000000")) return digits.reduce((sum, digit) => sum + digit, 0) % 5 === 0;
  const sum = digits.reduce((total, digit, index) => {
    // From the right, every second digit is doubled (index 12, 10, … from the left on 14 digits).
    if (index % 2 === 0) {
      const doubled = digit * 2;
      return total + (doubled > 9 ? doubled - 9 : doubled);
    }
    return total + digit;
  }, 0);
  return sum % 10 === 0;
}

export const siretSchema = z
  .string()
  .trim()
  .regex(/^\d{14}$/)
  .refine(isValidSiret, { message: "Ce numéro SIRET n'est pas valide (clé de contrôle)." });

/**
 * What the national company register (Sirene) says about a SIRET:
 * `unavailable` when the register can't be reached — the team still checks the Kbis.
 */
export const siretCheckSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("active"), name: z.string(), postalCode: z.string().nullable(), city: z.string().nullable() }),
  z.object({ status: z.literal("closed"), name: z.string() }),
  z.object({ status: z.literal("not-found") }),
  z.object({ status: z.literal("unavailable") }),
]);
export type SiretCheckDto = z.infer<typeof siretCheckSchema>;

/** The "Ouvrir ma boutique" form — same rules as apps/web's `validateMerchantApplication`. */
export const merchantApplicationRequestSchema = z.object({
  managerName: z.string().trim().min(2),
  storeName: z.string().trim().min(2).max(80),
  siret: siretSchema,
  address: z.string().trim().min(5),
  city: z.string().trim().min(2),
  postalCode: z.string().trim().regex(/^\d{5}$/),
  phone: z.string().trim().min(10).max(20),
  email: z.email(),
  specialties: z.array(merchantSpecialtySchema).max(6),
  services: z.array(merchantServiceSchema).max(4),
  estimatedReferenceCount: z.number().int().min(0).max(100_000),
  plan: z.enum(["decouverte", "pro", "business"]),
  kbisFileName: z.string().trim().min(1).max(255),
  /** From `POST /uploads/kbis` — the uploaded file itself (optional only for older clients). */
  kbisStorageKey: z.string().max(300).optional(),
});
export type MerchantApplicationRequest = z.infer<typeof merchantApplicationRequestSchema>;

export const merchantApplicationResponseSchema = z.object({
  id: z.string(),
  shopSlug: z.string(),
  createdAtIso: isoTimestampSchema,
});
export type MerchantApplicationResponse = z.infer<typeof merchantApplicationResponseSchema>;

/**
 * The aisles every shop starts with — created with a new shop (merchant
 * application) and by the database seed, so a fresh shop can list products
 * right away. Variant/titles mirror the store page's category rail.
 */
export const STANDARD_AISLES: ReadonlyArray<{
  slug: string;
  label: string;
  hint: string;
  variant?: "DEALS";
  promoSectionTitle?: string;
}> = [
  { slug: "bons-plans", label: "Bons plans", hint: "Deals de l'épicerie", variant: "DEALS" },
  { slug: "fruits", label: "Fruits", hint: "Mangues, pêches...", promoSectionTitle: "Fruits & tubercules" },
  { slug: "epices", label: "Épices", hint: "Mélanges & Poivres", promoSectionTitle: "Épices & condiments" },
  { slug: "feculents", label: "Féculents", hint: "Plantains, ignames...", promoSectionTitle: "Féculents & Céréales" },
  { slug: "viandes", label: "Viandes", hint: "Bœuf, volaille halal" },
  { slug: "epicerie-fine", label: "Épicerie fine", hint: "Miels & Sauces" },
  { slug: "boissons", label: "Boissons", hint: "Bissap, gingembre", promoSectionTitle: "Boissons et jus" },
  { slug: "legumes", label: "Légumes", hint: "Gombos, carottes" },
];

/**
 * Every aisle a reference sheet can be filed under: the standard ones plus
 * the rest of the catalog tree ("Arborescence MVP"). A shop doesn't start
 * with these — one is added to a shop the first time it lists a product
 * from it, so a new shop never shows a row of empty aisles.
 */
export const CATALOG_AISLES: ReadonlyArray<{ slug: string; label: string; hint: string; promoSectionTitle?: string }> = [
  ...STANDARD_AISLES.filter((aisle) => aisle.variant !== "DEALS"),
  { slug: "assaisonnements", label: "Assaisonnements", hint: "Sauces, bouillons, huiles" },
  { slug: "conserves", label: "Conserves", hint: "Tomates, poissons, plats" },
  { slug: "produits-laitiers", label: "Laits & produits laitiers", hint: "Laits en poudre, concentrés" },
  { slug: "poissons-fruits-de-mer", label: "Poissons & fruits de mer", hint: "Surgelés, secs et fumés" },
  { slug: "surgeles", label: "Surgelés", hint: "Légumes, feuilles, plats" },
  { slug: "snacks-confiseries", label: "Snacks & confiseries", hint: "Chips de plantain, bonbons" },
  { slug: "pains-patisseries", label: "Pains & pâtisseries", hint: "Galettes, pains plats" },
  { slug: "aides-culinaires", label: "Aides culinaires", hint: "Pâtisserie, arômes, miel" },
  { slug: "non-alimentaire", label: "Non alimentaire", hint: "Produits du quotidien" },
  { slug: "beaute-bien-etre", label: "Beauté & bien-être", hint: "Soins, cheveux, cosmétiques" },
];

// ── Readiness ("prête à recevoir des commandes") ────────────────────────────

/** Active products in stock a shop needs before it can open. */
export const SHOP_READINESS_MIN_PRODUCTS = 10;

export const shopReadinessItemKeySchema = z.enum([
  "approved",
  "location",
  "opening-hours",
  "phone",
  "products",
  "reachable-manager",
  "card-payments",
  "push",
  "alert-test",
]);
export type ShopReadinessItemKey = z.infer<typeof shopReadinessItemKeySchema>;

export const shopReadinessItemSchema = z.object({
  key: shopReadinessItemKeySchema,
  label: z.string(),
  /** What is missing or what was found, in a sentence. */
  detail: z.string(),
  done: z.boolean(),
  /** Required to open; the others are recommendations. */
  required: z.boolean(),
});
export type ShopReadinessItemDto = z.infer<typeof shopReadinessItemSchema>;

export const shopReadinessSchema = z.object({
  items: z.array(shopReadinessItemSchema),
  /** Every required item is done: "Ouvrir ma boutique" is allowed. */
  canOpen: z.boolean(),
  /** Listed for customers (approved and opened). */
  isOnline: z.boolean(),
  openedAtIso: z.string().nullable(),
  ordersPausedAtIso: z.string().nullable(),
});
export type ShopReadinessDto = z.infer<typeof shopReadinessSchema>;
