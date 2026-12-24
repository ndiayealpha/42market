import { z } from "zod";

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

/**
 * What a block links to, picked from the database: a shop's page or one of
 * its products. The API derives `href` from it (on save, and again on every
 * public read, so a renamed slug never leaves a dead link) and hides the
 * block while the target isn't visible to customers.
 */
export const homePromoTargetSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("SHOP"), shopId: z.string().min(1).max(64) }),
  z.object({ type: z.literal("PRODUCT"), productId: z.string().min(1).max(64) }),
]);
export type HomePromoTarget = z.infer<typeof homePromoTargetSchema>;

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
  /** Null: `href` is a free link. Absent in content saved before targets existed. */
  target: homePromoTargetSchema.nullable().default(null),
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
/** `target` goes with `href` (the destination), `ctaEnabled`/`ctaLabel` with "cta", the three shape lines with "shape". */
export type HomePromoField = Exclude<keyof HomePromoContent, "ctaEnabled" | "ctaLabel" | "target" | "shapeTop" | "shapeValue" | "shapeBottom"> | "cta" | "shape";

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
      target: null,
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
      target: null,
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
      target: null,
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
      target: null,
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
    const field = key === "ctaEnabled" || key === "ctaLabel" ? "cta" : key === "target" ? "href" : SHAPE_KEYS.has(key) ? "shape" : key;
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

// --- Public read ---

export const publicHomePromoSchema = z.object({
  id: z.string(),
  template: z.enum(HOME_PROMO_TEMPLATES),
  content: homePromoContentSchema,
});
export type PublicHomePromo = z.infer<typeof publicHomePromoSchema>;

/** `promos` is empty when the section is off; only published, active, in-period promos, in order. */
export const homePromosResponseSchema = z.object({
  settings: homePromoSettingsSchema,
  promos: z.array(publicHomePromoSchema),
});
export type HomePromosResponse = z.infer<typeof homePromosResponseSchema>;

// --- Admin ---

export const HOME_PROMO_STATUSES = ["DRAFT", "PUBLISHED"] as const;
export type HomePromoStatus = (typeof HOME_PROMO_STATUSES)[number];

/** Where a promo stands for visitors right now. */
/** UNAVAILABLE: would be live, but its shop/product isn't visible to customers (closed shop, product withdrawn). */
export const HOME_PROMO_VISIBILITIES = ["LIVE", "SCHEDULED", "EXPIRED", "DRAFT", "INACTIVE", "UNAVAILABLE"] as const;
export type HomePromoVisibility = (typeof HOME_PROMO_VISIBILITIES)[number];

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
  /** What `content.target` points at today (null for a free link or a deleted target). */
  targetInfo: z
    .object({
      shopName: z.string(),
      productName: z.string().nullable(),
      href: z.string(),
      /** False: the block is hidden from the home page until the target is visible again. */
      available: z.boolean(),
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

export const homePromoTargetSearchQuerySchema = z.object({
  q: z.string().trim().max(80).default(""),
  /** Products only: limit the search to one shop. */
  shopId: z.string().min(1).max(64).optional(),
});
export type HomePromoTargetSearchQuery = z.infer<typeof homePromoTargetSearchQuerySchema>;

/** Only shops customers can see are offered. */
export const homePromoShopOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  city: z.string().nullable(),
  imageUrl: z.string().nullable(),
});
export type HomePromoShopOption = z.infer<typeof homePromoShopOptionSchema>;

/** Only active products of visible shops are offered. */
export const homePromoProductOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  packagingLabel: z.string(),
  price: z.number(),
  imageUrl: z.string().nullable(),
  shopId: z.string(),
  shopName: z.string(),
});
export type HomePromoProductOption = z.infer<typeof homePromoProductOptionSchema>;
