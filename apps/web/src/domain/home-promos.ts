import {
  type HomePromoContent,
  type HomePromoDesign,
  type HomePromoLayout,
  type HomePromoProductCard,
  type HomePromoShopCard,
  type HomePromoTheme,
  latitudeSchema,
  longitudeSchema,
  type PublicHomePromo,
} from "@42markets/contracts";

import type { PromoSectionItem } from "@/src/components/organisms/PromoSection/PromoSection";

import type { Coordinates } from "./geolocation";

/** Real figures from live products: how many promos run, and the best running discount. */
export interface DealFigures {
  promoCount: number;
  maxDiscountPercent: number;
}

/** One width per layout, so the single-row rail stays even whatever the team creates. */
const CARD_WIDTH: Record<HomePromoLayout, number> = { "media-framed": 600, "media-bleed": 600, text: 560 };

export const HOME_PROMO_HINT = "Glissez horizontalement pour parcourir les bannières promotionnelles";

/**
 * What a shop or product block shows of its target, read live by the API:
 * a product's prices are the product's own, never typed in the admin.
 */
export type HomePromoTileTarget =
  | { kind: "SHOP"; name: string; city?: string }
  | { kind: "PRODUCT"; name: string; shopName: string; price: number; compareAtPrice?: number };

/** What a block leads to, as the API sends it (the public rail) or the admin preview rebuilds it. */
export type HomePromoTileSource = { kind: "LINK" } | { kind: "SHOP"; shop: HomePromoShopCard } | { kind: "PRODUCT"; product: HomePromoProductCard };

/** What one home promo tile (Figma 332×166) shows. */
export interface HomePromoTileItem {
  id: string;
  theme: HomePromoTheme;
  colors: HomePromoContent["colors"];
  badgeLabel: string;
  eyebrow?: string;
  title: string;
  /** Shown inline right after the title, in the accent color ("-50%"). */
  highlight?: string;
  description?: string;
  tag?: string;
  /** The whole tile is a link to it — every public block has one, whether or not its button is shown. */
  href?: string;
  /** Accessible name of that link: "Voir Mangue chez Épicerie du coin", "Voir l'épicerie …", else the button's label. */
  linkLabel: string;
  /** A link out of the site (https): opened with rel="noopener noreferrer". */
  external: boolean;
  /** Shows the « ctaLabel → » button — only a visual: the tile is a link without it. */
  showCta: boolean;
  ctaLabel: string;
  media?: { src: string; alt: string };
  /** The shop or product the tile leads to; its name, city or prices are shown. */
  target?: HomePromoTileTarget;
  /** Figma "Bannières" model; omitted: the classic tile colored by `theme`. */
  design?: HomePromoDesign;
  /** Lines inside a `forme-*` model's shape. */
  shape?: { top?: string; value?: string; bottom?: string };
}

/**
 * A promo configured in the admin space → the home tile that shows it.
 * "Bons plans" with live figures swaps its typed title for real numbers
 * (only when promos actually run — never an invented figure).
 *
 * A shop or product block is always a link (its page) and shows what the
 * API read from the database: the product's name and real prices (the typed
 * highlight is dropped, a shape's value becomes the real discount), the
 * shop's name and city; the photo is the block's own, else the target's.
 */
export function toHomePromoTile(id: string, content: HomePromoContent, figures: DealFigures | null, source: HomePromoTileSource = { kind: "LINK" }): HomePromoTileItem {
  const live = source.kind === "LINK" && content.liveFigures && figures && figures.promoCount > 0 ? figures : null;
  const own = content.imageUrl ? { src: content.imageUrl, alt: content.imageAlt ?? "" } : undefined;
  const shape = { top: content.shapeTop ?? undefined, value: content.shapeValue ?? undefined, bottom: content.shapeBottom ?? undefined };
  const base = {
    id,
    theme: content.theme,
    colors: content.colors,
    badgeLabel: content.badgeLabel,
    tag: content.tag ?? undefined,
    showCta: content.ctaEnabled,
    ctaLabel: content.ctaLabel,
    design: content.design ?? undefined,
  };

  if (source.kind === "PRODUCT") {
    const { product } = source;
    const percent = product.discountPercent ?? undefined;
    return {
      ...base,
      title: content.title,
      href: content.href,
      linkLabel: `Voir ${product.name} chez ${product.shopName}`,
      external: false,
      media: own ?? (product.imageUrl ? { src: product.imageUrl, alt: product.name } : undefined),
      target: { kind: "PRODUCT", name: product.name, shopName: product.shopName, price: product.price, compareAtPrice: product.compareAtPrice ?? undefined },
      shape: { ...shape, value: percent !== undefined ? `-${percent}%` : undefined },
    };
  }
  if (source.kind === "SHOP") {
    const { shop } = source;
    return {
      ...base,
      title: content.title,
      description: content.description ?? undefined,
      href: content.href,
      linkLabel: `Voir l'épicerie ${shop.name}`,
      external: false,
      media: own ?? (shop.imageUrl ? { src: shop.imageUrl, alt: shop.name } : undefined),
      target: { kind: "SHOP", name: shop.name, city: shop.city ?? undefined },
      shape,
    };
  }
  return {
    ...base,
    eyebrow: content.eyebrow ?? undefined,
    title: live ? "Jusqu'à" : content.title,
    highlight: live ? `-${live.maxDiscountPercent}%` : (content.highlight ?? undefined),
    description: live ? `${live.promoCount} produit${live.promoCount > 1 ? "s" : ""} en promotion dans vos épiceries` : (content.description ?? undefined),
    href: content.href,
    linkLabel: content.ctaLabel,
    external: content.href.startsWith("https://"),
    media: own,
    shape,
  };
}

export function toHomePromoTiles(promos: PublicHomePromo[], figures: DealFigures | null): HomePromoTileItem[] {
  return promos.map((promo) => toHomePromoTile(promo.id, promo.content, figures, promo));
}

/**
 * The place the rail is asked for: rounded to 2 decimals (about 1 km — enough
 * to find the zone, no more precise position leaves the browser). Null when
 * outside the API's bounds, which would refuse it: only the national blocks then.
 */
export function homePromoPosition(coordinates: Coordinates): { lat: number; lng: number } | null {
  const round = (value: number) => Math.round(value * 100) / 100;
  const lat = round(coordinates.latitude);
  const lng = round(coordinates.longitude);
  return latitudeSchema.safeParse(lat).success && longitudeSchema.safeParse(lng).success ? { lat, lng } : null;
}

/** Below 1024px the home keeps its mobile carousel: the same promo → the PromoCard that shows it. */
export function toPromoSectionItem(id: string, content: HomePromoContent, figures: DealFigures | null): PromoSectionItem {
  const live = content.liveFigures && figures && figures.promoCount > 0 ? figures : null;
  return {
    id,
    layout: content.layout,
    theme: content.theme,
    colors: content.colors,
    width: CARD_WIDTH[content.layout],
    glow: true,
    badge: { label: content.badgeLabel, icon: content.badgeIcon ?? undefined },
    title: live ? "Jusqu'à" : content.title,
    highlight: live ? `-${live.maxDiscountPercent}%` : (content.highlight ?? undefined),
    description: live ? `${live.promoCount} produit${live.promoCount > 1 ? "s" : ""} en promotion dans vos épiceries` : (content.description ?? undefined),
    tag: content.tag ?? undefined,
    href: content.href,
    ctaLabel: content.ctaLabel,
    media: content.imageUrl ? { src: content.imageUrl, alt: content.imageAlt ?? "" } : undefined,
  };
}

export function toPromoSectionItems(promos: PublicHomePromo[], figures: DealFigures | null): PromoSectionItem[] {
  return promos.map((promo) => toPromoSectionItem(promo.id, promo.content, figures));
}
