import { z } from "zod";

import { latitudeSchema, longitudeSchema } from "./geo.js";

/**
 * "Offres en cours & Arrivages" — the home page's promotional rail, managed
 * from the admin space.
 *
 * Two distinct notions, never mixed up:
 * - a TEMPLATE is a reusable visual model defined here, in code (which
 *   fields it exposes, its defaults): adding one is a code change, since it
 *   may need rendering work;
 * - a PROMO is an instance the team creates from a template and configures
 *   (stored in `home_promos`).
 */

export const HOME_PROMO_TEMPLATES = ["DEALS", "ANTI_GASPI", "NEW_ARRIVALS", "CUSTOM"] as const;
export type HomePromoTemplate = (typeof HOME_PROMO_TEMPLATES)[number];

/** Color presets of the home banners (apps/web PromoCard.themes.ts holds their actual colors). */
export const HOME_PROMO_THEMES = ["ciel", "rose", "pistache", "creme", "bordeaux", "pierre"] as const;
export type HomePromoTheme = (typeof HOME_PROMO_THEMES)[number];

export const HOME_PROMO_LAYOUTS = ["media-framed", "media-bleed", "text"] as const;
export type HomePromoLayout = (typeof HOME_PROMO_LAYOUTS)[number];

export const HOME_PROMO_BADGE_ICONS = ["zap", "leaf", "tag", "sparkle", "star", "store", "clock"] as const;
export type HomePromoBadgeIcon = (typeof HOME_PROMO_BADGE_ICONS)[number];

/** Colors the team may override on top of the theme. */
export const HOME_PROMO_COLOR_KEYS = ["bgFrom", "bgTo", "title", "text", "badgeBg", "badgeFg", "ctaBg", "ctaFg"] as const;
export type HomePromoColorKey = (typeof HOME_PROMO_COLOR_KEYS)[number];

/**
 * Figma "Bannières" (Parcours utilisateur 16.12.2026): 22 fixed visual
 * models for the computer tile (≥1024px). `image-*` show the promo's photo
 * on the right, `forme-*` a decorative shape carrying three short lines
 * (shapeTop / shapeValue / shapeBottom). Null: the classic tile, colored by
 * `theme`. The mobile card always follows `theme`/`layout`.
 */
export const HOME_PROMO_DESIGNS = [
  "image-ciel",
  "image-sable",
  "image-mangue",
  "image-citron",
  "image-menthe",
  "image-lagon",
  "image-lavande",
  "image-orchidee",
  "image-epice",
  "image-tropical",
  "image-nuit",
  "forme-flash",
  "forme-fret",
  "forme-sceau",
  "forme-lot",
  "forme-coupon",
  "forme-horaires",
  "forme-retrait",
  "forme-fidelite",
  "forme-groupe",
  "forme-evenement",
  "forme-frais",
] as const;
export type HomePromoDesign = (typeof HOME_PROMO_DESIGNS)[number];

export const isShapeDesign = (design: HomePromoDesign | null): boolean => design?.startsWith("forme-") ?? false;

const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Couleur au format #RRGGBB.");

/** A site path ("/main/bons-plans?remise=20") or an https URL — never another scheme. */
export const homePromoHrefSchema = z
  .string()
  .trim()
  .max(500)
  .refine((value) => (value.startsWith("/") && !value.startsWith("//")) || /^https:\/\/[^\s]+$/.test(value), "Lien interne (/…) ou adresse https://.")
  .refine((value) => !/\s/.test(value), "Le lien ne doit pas contenir d'espace.");

/** A site-relative image: an uploaded one (/media/public/…) or one of the app's own assets. */
export const homePromoImageUrlSchema = z
  .string()
  .regex(/^\/(?!\/)[A-Za-z0-9/_.-]+\.(?:jpe?g|png|webp)$/i, "Image invalide.")
  .refine((value) => !value.includes(".."), "Image invalide.");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((value) => (value ? value : null));

/** What a promo shows. Every template uses this one shape; its definition says which fields it exposes. */
export const homePromoContentSchema = z.object({
  badgeLabel: z.string().trim().min(1, "Badge requis.").max(40),
  badgeIcon: z.enum(HOME_PROMO_BADGE_ICONS).nullable(),
  /** Small capitals line above the title. Absent in content saved before it existed. */
  eyebrow: optionalText(60).default(null),
  title: z.string().trim().min(1, "Titre requis.").max(80),
  /** Big line under the title ("-30 %"). */
  highlight: optionalText(20),
  description: optionalText(160),
  tag: optionalText(40),
  ctaEnabled: z.boolean(),
  ctaLabel: z.string().trim().min(1, "Texte du bouton requis.").max(40),
  href: homePromoHrefSchema,
  imageUrl: homePromoImageUrlSchema.nullable(),
  imageAlt: optionalText(120),
  layout: z.enum(HOME_PROMO_LAYOUTS),
  theme: z.enum(HOME_PROMO_THEMES),
  colors: z.partialRecord(z.enum(HOME_PROMO_COLOR_KEYS), hexColor),
  /** DEALS only: show the real promo count and best running discount instead of the typed title/highlight. */
  liveFigures: z.boolean(),
  /** Computer tile model; absent in content saved before models existed. */
  design: z.enum(HOME_PROMO_DESIGNS).nullable().default(null),
  /** The three lines inside a `forme-*` shape ("SAUVEZ" / "-60%" / "Dès 17h30"). */
  shapeTop: optionalText(24).default(null),
  shapeValue: optionalText(12).default(null),
  shapeBottom: optionalText(24).default(null),
});
export type HomePromoContent = z.infer<typeof homePromoContentSchema>;
/** `ctaEnabled`/`ctaLabel` go with "cta", the three shape lines with "shape". */
export type HomePromoField = Exclude<keyof HomePromoContent, "ctaEnabled" | "ctaLabel" | "shapeTop" | "shapeValue" | "shapeBottom"> | "cta" | "shape";

const SHAPE_KEYS = new Set<string>(["shapeTop", "shapeValue", "shapeBottom"]);

export interface HomePromoTemplateDefinition {
  label: string;
  description: string;
  /** Fields the editor shows for this template; the others keep the defaults. */
  fields: readonly HomePromoField[];
  defaults: HomePromoContent;
}

const COMMON_FIELDS = ["badgeLabel", "eyebrow", "title", "description", "tag", "cta", "href", "theme", "colors", "layout", "design", "shape"] as const satisfies readonly HomePromoField[];

const NO_DESIGN = { design: null, shapeTop: null, shapeValue: null, shapeBottom: null } as const;

export const HOME_PROMO_TEMPLATE_DEFINITIONS: Record<HomePromoTemplate, HomePromoTemplateDefinition> = {
  DEALS: {
    label: "Bons plans des épiceries",
    description: "Réductions en cours, avec la meilleure remise réelle en option.",
    fields: [...COMMON_FIELDS, "highlight", "imageUrl", "imageAlt", "badgeIcon", "liveFigures"],
    defaults: {
      badgeLabel: "Bons plans de vos épiceries",
      badgeIcon: null,
      eyebrow: null,
      title: "Promotions en cours",
      highlight: null,
      description: "Arrivages frais & épicerie du monde, à prix réduit",
      tag: "Click & Collect gratuit",
      ctaEnabled: true,
      ctaLabel: "Voir les promotions en cours",
      href: "/main/bons-plans",
      imageUrl: null,
      imageAlt: null,
      layout: "media-framed",
      theme: "ciel",
      colors: {},
      liveFigures: true,
      ...NO_DESIGN,
    },
  },
  ANTI_GASPI: {
    label: "Anti-gaspi",
    description: "Produits à dates courtes à prix réduit.",
    fields: [...COMMON_FIELDS, "imageUrl", "imageAlt"],
    defaults: {
      badgeLabel: "Anti-gaspi",
      badgeIcon: "leaf",
      eyebrow: null,
      title: "Dates courtes à prix réduit",
      highlight: null,
      description: "Sauvez de bons produits avant leur date, au comptoir de vos commerçants.",
      tag: "Promotions des épiceries",
      ctaEnabled: true,
      ctaLabel: "Voir les produits anti-gaspi",
      href: "/main/bons-plans",
      imageUrl: null,
      imageAlt: null,
      layout: "text",
      theme: "pierre",
      colors: {},
      liveFigures: false,
      ...NO_DESIGN,
    },
  },
  NEW_ARRIVALS: {
    label: "Nouveaux arrivages",
    description: "Les produits ajoutés récemment par les épiceries.",
    fields: [...COMMON_FIELDS, "imageUrl", "imageAlt"],
    defaults: {
      badgeLabel: "Nouveaux arrivages",
      badgeIcon: "zap",
      eyebrow: null,
      title: "Tout juste arrivé",
      highlight: null,
      description: "Les produits ajoutés ces derniers jours par vos épiceries.",
      tag: "Quantités limitées au stock en rayon",
      ctaEnabled: true,
      ctaLabel: "Voir les nouveaux arrivages",
      href: "/main/nouveaux-arrivages",
      imageUrl: null,
      imageAlt: null,
      layout: "text",
      theme: "bordeaux",
      colors: {},
      liveFigures: false,
      ...NO_DESIGN,
    },
  },
  CUSTOM: {
    label: "Promotion personnalisée",
    description: "Contenu, couleurs et destination libres.",
    fields: [...COMMON_FIELDS, "highlight", "imageUrl", "imageAlt", "badgeIcon"],
    defaults: {
      badgeLabel: "À la une",
      badgeIcon: "sparkle",
      eyebrow: null,
      title: "Votre titre",
      highlight: null,
      description: null,
      tag: null,
      ctaEnabled: true,
      ctaLabel: "Découvrir",
      href: "/main/home",
      imageUrl: null,
      imageAlt: null,
      layout: "text",
      theme: "creme",
      colors: {},
      liveFigures: false,
      ...NO_DESIGN,
    },
  },
};

/**
 * True while a block still carries its template's placeholder title (the
 * custom template's "Votre titre") — such a block can't be published, so a
 * half-filled draft never reaches the home page.
 */
export function hasPlaceholderPromoTitle(template: HomePromoTemplate, content: Pick<HomePromoContent, "title">): boolean {
  return template === "CUSTOM" && content.title.trim().toLowerCase() === HOME_PROMO_TEMPLATE_DEFINITIONS.CUSTOM.defaults.title.toLowerCase();
}

/**
 * Keeps only what the template exposes: every other field goes back to the
 * template's default (e.g. `liveFigures` can't be switched on for a custom
 * promo), so stored content always matches its template.
 */
export function normalizeHomePromoContent(template: HomePromoTemplate, content: HomePromoContent): HomePromoContent {
  const definition = HOME_PROMO_TEMPLATE_DEFINITIONS[template];
  const allowed = new Set<string>(definition.fields);
  const result = { ...definition.defaults };
  for (const key of Object.keys(content) as Array<keyof HomePromoContent>) {
    const field = key === "ctaEnabled" || key === "ctaLabel" ? "cta" : SHAPE_KEYS.has(key) ? "shape" : key;
    if (allowed.has(field)) (result as Record<string, unknown>)[key] = content[key];
  }
  // An image needs its alternative text field too; dropping the image drops it.
  if (!result.imageUrl) result.imageAlt = null;
  return result;
}

// --- Section settings ---

export const HOME_PROMO_SPEED_RANGE = { min: 10, max: 120 } as const;

export const homePromoSettingsSchema = z.object({
  /** Off: the section disappears from the home page entirely. */
  enabled: z.boolean(),
  title: z.string().trim().min(1, "Titre requis.").max(80),
  seeAllLabel: z.string().trim().min(1).max(40),
  seeAllHref: homePromoHrefSchema,
  autoScroll: z.boolean(),
  /** Auto-scroll speed, in pixels per second. */
  speedPxPerSecond: z.number().int().min(HOME_PROMO_SPEED_RANGE.min).max(HOME_PROMO_SPEED_RANGE.max),
  pauseOnHover: z.boolean(),
});
export type HomePromoSettings = z.infer<typeof homePromoSettingsSchema>;

// --- Destination and diffusion ---

export const HOME_PROMO_KINDS = ["SHOP", "PRODUCT", "LINK"] as const;
export type HomePromoKind = (typeof HOME_PROMO_KINDS)[number];

export const HOME_PROMO_SCOPES = ["LOCAL", "ZONES", "NATIONAL"] as const;
export type HomePromoScope = (typeof HOME_PROMO_SCOPES)[number];

const entityId = z.string().min(1).max(64);

/**
 * What a block leads to: a shop's page, one of its products, or a free link
 * (`content.href`). The API derives `href` for a shop or product — on save
 * and on every public read, so a renamed slug never leaves a dead link.
 */
export const homePromoTargetSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("SHOP"), shopId: entityId }),
  z.object({ kind: z.literal("PRODUCT"), productId: entityId }),
  z.object({ kind: z.literal("LINK") }),
]);
export type HomePromoTarget = z.infer<typeof homePromoTargetSchema>;

/** Who sees it: customers in the target shop's zone (LOCAL), in chosen zones, or everyone. */
export const homePromoDeliverySchema = z.discriminatedUnion("scope", [
  z.object({ scope: z.literal("LOCAL") }),
  z.object({ scope: z.literal("ZONES"), zoneIds: z.array(entityId).min(1, "Choisissez au moins une zone.").max(100) }),
  z.object({ scope: z.literal("NATIONAL") }),
]);
export type HomePromoDelivery = z.infer<typeof homePromoDeliverySchema>;

/** Always sent together: LOCAL needs a shop to follow, so it can't go with a free link. */
export const homePromoTargetingSchema = z
  .object({ target: homePromoTargetSchema, delivery: homePromoDeliverySchema })
  .refine(({ target, delivery }) => !(target.kind === "LINK" && delivery.scope === "LOCAL"), {
    message: "Un lien libre n'a pas d'épicerie : choisissez des zones ou « National ».",
    path: ["delivery"],
  });
export type HomePromoTargeting = z.infer<typeof homePromoTargetingSchema>;

/** Why a shop or product block can't be shown to customers right now. */
export const HOME_PROMO_UNAVAILABLE_REASONS = ["SHOP_NOT_LISTED", "PRODUCT_INACTIVE", "OUT_OF_STOCK", "PROMO_ENDED", "PROMO_NOT_STARTED", "NO_PROMO"] as const;
export type HomePromoUnavailableReason = (typeof HOME_PROMO_UNAVAILABLE_REASONS)[number];

// --- Public read ---

/** The public rail never carries more blocks than this. */
export const HOME_PROMO_MAX_TILES = 10;

/** The shop a block leads to, as read live in the database. */
export const homePromoShopCardSchema = z.object({
  name: z.string(),
  slug: z.string(),
  imageUrl: z.string().nullable(),
  city: z.string().nullable(),
});
export type HomePromoShopCard = z.infer<typeof homePromoShopCardSchema>;

/**
 * The product a block leads to, read live: prices are the product's own,
 * never typed in the admin. `compareAtPrice` and `discountPercent` are set
 * while its promotion runs — always, on the public rail, which only shows such products.
 */
export const homePromoProductCardSchema = z.object({
  name: z.string(),
  imageUrl: z.string().nullable(),
  price: z.number(),
  compareAtPrice: z.number().nullable(),
  discountPercent: z.number().int().nullable(),
  shopName: z.string(),
  shopSlug: z.string(),
});
export type HomePromoProductCard = z.infer<typeof homePromoProductCardSchema>;

const publicPromoBase = { id: z.string(), template: z.enum(HOME_PROMO_TEMPLATES), content: homePromoContentSchema };

/** For a shop or product block, `content.href` is the target's current page. */
export const publicHomePromoSchema = z.discriminatedUnion("kind", [
  z.object({ ...publicPromoBase, kind: z.literal("LINK") }),
  z.object({ ...publicPromoBase, kind: z.literal("SHOP"), shop: homePromoShopCardSchema }),
  z.object({ ...publicPromoBase, kind: z.literal("PRODUCT"), product: homePromoProductCardSchema }),
]);
export type PublicHomePromo = z.infer<typeof publicHomePromoSchema>;

/**
 * `GET /home-promos?lat=&lng=` — the visitor's place decides which blocks
 * apply (same bounds as the other geo endpoints). Both or neither: without
 * them, only the national blocks show.
 */
export const homePromosQuerySchema = z
  .object({
    lat: z.coerce.number().pipe(latitudeSchema).optional(),
    lng: z.coerce.number().pipe(longitudeSchema).optional(),
  })
  .refine((query) => (query.lat === undefined) === (query.lng === undefined), { message: "lat et lng vont ensemble.", path: ["lat"] });
export type HomePromosQuery = z.infer<typeof homePromosQuerySchema>;

/** `promos` is empty when the section is off; only published, active, in-period promos meant for the visitor, in order. */
export const homePromosResponseSchema = z.object({
  settings: homePromoSettingsSchema,
  promos: z.array(publicHomePromoSchema),
});
export type HomePromosResponse = z.infer<typeof homePromosResponseSchema>;

// --- Admin ---

export const HOME_PROMO_STATUSES = ["DRAFT", "PUBLISHED"] as const;
export type HomePromoStatus = (typeof HOME_PROMO_STATUSES)[number];

/** Where a promo stands for visitors right now. */
/** UNAVAILABLE: would be live, but its shop/product isn't visible to customers (closed shop, product withdrawn, promotion over, out of stock). */
export const HOME_PROMO_VISIBILITIES = ["LIVE", "SCHEDULED", "EXPIRED", "DRAFT", "INACTIVE", "UNAVAILABLE"] as const;
export type HomePromoVisibility = (typeof HOME_PROMO_VISIBILITIES)[number];

/** The product's own promotion as stored (running or not) — read-only in the admin. */
export const homePromoPromotionSchema = z.object({
  price: z.number(),
  compareAtPrice: z.number(),
  discountPercent: z.number().int(),
  startsAtIso: z.string().nullable(),
  endsAtIso: z.string().nullable(),
});
export type HomePromoPromotion = z.infer<typeof homePromoPromotionSchema>;

/** Only shops customers can see are offered. */
export const homePromoShopOptionSchema = homePromoShopCardSchema.extend({
  id: z.string(),
  /** The shop's launch zone — where a LOCAL block shows. */
  zone: z.object({ id: z.string(), name: z.string() }).nullable(),
});
export type HomePromoShopOption = z.infer<typeof homePromoShopOptionSchema>;

/**
 * A product of a visible shop. The card fields are what the home tile shows
 * today (promotion running or not); `promotion` is the stored one;
 * `unavailableReason` null = the block can show it.
 */
export const homePromoProductOptionSchema = homePromoProductCardSchema.extend({
  id: z.string(),
  shopId: z.string(),
  packagingLabel: z.string(),
  promotion: homePromoPromotionSchema.nullable(),
  unavailableReason: z.enum(HOME_PROMO_UNAVAILABLE_REASONS).nullable(),
});
export type HomePromoProductOption = z.infer<typeof homePromoProductOptionSchema>;

export const adminHomePromoSchema = z.object({
  id: z.string(),
  template: z.enum(HOME_PROMO_TEMPLATES),
  status: z.enum(HOME_PROMO_STATUSES),
  isActive: z.boolean(),
  position: z.number().int(),
  startsAtIso: z.string().nullable(),
  endsAtIso: z.string().nullable(),
  visibility: z.enum(HOME_PROMO_VISIBILITIES),
  content: homePromoContentSchema,
  kind: z.enum(HOME_PROMO_KINDS),
  scope: z.enum(HOME_PROMO_SCOPES),
  /** ZONES blocks only: the chosen zones (inactive ones never match a visitor). */
  zones: z.array(z.object({ id: z.string(), name: z.string(), isActive: z.boolean() })),
  /** What the shop or product block leads to today (null for a free link). */
  targetInfo: z
    .object({
      shop: homePromoShopOptionSchema,
      /** Set for a PRODUCT block (its shop is `shop`). */
      product: homePromoProductOptionSchema.nullable(),
      href: z.string(),
      /** False: the block is hidden from the home page until the target is visible again. */
      available: z.boolean(),
      unavailableReason: z.enum(HOME_PROMO_UNAVAILABLE_REASONS).nullable(),
    })
    .nullable(),
  updatedAtIso: z.string(),
});
export type AdminHomePromo = z.infer<typeof adminHomePromoSchema>;

export const adminHomePromosResponseSchema = z.object({
  settings: homePromoSettingsSchema,
  promos: z.array(adminHomePromoSchema),
});
export type AdminHomePromosResponse = z.infer<typeof adminHomePromosResponseSchema>;

const periodFields = {
  startsAtIso: z.iso.datetime({ offset: true }).nullable(),
  endsAtIso: z.iso.datetime({ offset: true }).nullable(),
};
const validPeriod = (value: { startsAtIso?: string | null; endsAtIso?: string | null }) =>
  !value.startsAtIso || !value.endsAtIso || new Date(value.endsAtIso) > new Date(value.startsAtIso);
const PERIOD_MESSAGE = { message: "La fin de publication doit être après le début.", path: ["endsAtIso"] };

export const createHomePromoRequestSchema = z.object({
  template: z.enum(HOME_PROMO_TEMPLATES),
});
export type CreateHomePromoRequest = z.infer<typeof createHomePromoRequestSchema>;

export const updateHomePromoRequestSchema = z
  .object({
    content: homePromoContentSchema.optional(),
    /** Destination and diffusion, together. A new block starts as a free link shown to everyone. */
    targeting: homePromoTargetingSchema.optional(),
    status: z.enum(HOME_PROMO_STATUSES).optional(),
    isActive: z.boolean().optional(),
    ...periodFields,
  })
  .partial({ startsAtIso: true, endsAtIso: true })
  .refine(validPeriod, PERIOD_MESSAGE);
export type UpdateHomePromoRequest = z.infer<typeof updateHomePromoRequestSchema>;

export const reorderHomePromosRequestSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(500),
});
export type ReorderHomePromosRequest = z.infer<typeof reorderHomePromosRequestSchema>;

// --- Admin: picking a target ---

export const homePromoShopSearchQuerySchema = z.object({
  q: z.string().trim().max(80).default(""),
});
export type HomePromoShopSearchQuery = z.infer<typeof homePromoShopSearchQuerySchema>;

/** A product is picked among one shop's own. */
export const homePromoProductSearchQuerySchema = homePromoShopSearchQuerySchema.extend({
  shopId: entityId,
});
export type HomePromoProductSearchQuery = z.infer<typeof homePromoProductSearchQuerySchema>;

// --- Measure: impressions and clicks ---

export const HOME_PROMO_EVENT_TYPES = ["impression", "click"] as const;
export type HomePromoEventType = (typeof HOME_PROMO_EVENT_TYPES)[number];

/** One batch per request, so a page can report everything it saw at once. */
export const HOME_PROMO_EVENTS_MAX = 20;

/**
 * `POST /home-promos/events` — what a visitor's page saw and clicked. `lat`/`lng`
 * (rounded by the page, both or neither) only serve to find the visitor's zone:
 * the API keeps the zone, never the position. Unknown promo ids are ignored.
 */
export const homePromoEventsRequestSchema = z
  .object({
    events: z.array(z.object({ promoId: entityId, type: z.enum(HOME_PROMO_EVENT_TYPES) })).min(1).max(HOME_PROMO_EVENTS_MAX),
    lat: latitudeSchema.optional(),
    lng: longitudeSchema.optional(),
  })
  .refine((body) => (body.lat === undefined) === (body.lng === undefined), { message: "lat et lng vont ensemble.", path: ["lat"] });
export type HomePromoEventsRequest = z.infer<typeof homePromoEventsRequestSchema>;

const homePromoCountsSchema = z.object({ impressions: z.number().int(), clicks: z.number().int() });
export type HomePromoCounts = z.infer<typeof homePromoCountsSchema>;

/** `GET /admin/home-promos/stats` — per block, over the last 7 and 30 Paris days (today included); a block with no event yet is absent. */
export const adminHomePromoStatsResponseSchema = z.object({
  stats: z.array(z.object({ promoId: z.string(), last7Days: homePromoCountsSchema, last30Days: homePromoCountsSchema })),
});
export type AdminHomePromoStatsResponse = z.infer<typeof adminHomePromoStatsResponseSchema>;
