import type { HomePromoContent, HomePromoDesign, HomePromoLayout, HomePromoTheme, PublicHomePromo } from "@42markets/contracts";

import type { PromoSectionItem } from "@/src/components/organisms/PromoSection/PromoSection";

/** Real figures from live products: how many promos run, and the best running discount. */
export interface DealFigures {
  promoCount: number;
  maxDiscountPercent: number;
}

/** One width per layout, so the single-row rail stays even whatever the team creates. */
const CARD_WIDTH: Record<HomePromoLayout, number> = { "media-framed": 600, "media-bleed": 600, text: 560 };

export const HOME_PROMO_HINT = "Glissez horizontalement pour parcourir les bannières promotionnelles";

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
  /** Omitted: informational tile, no link. */
  href?: string;
  ctaLabel: string;
  media?: { src: string; alt: string };
  /** Figma "Bannières" model; omitted: the classic tile colored by `theme`. */
  design?: HomePromoDesign;
  /** Lines inside a `forme-*` model's shape. */
  shape?: { top?: string; value?: string; bottom?: string };
}

/**
 * A promo configured in the admin space → the home tile that shows it.
 * "Bons plans" with live figures swaps its typed title for real numbers
 * (only when promos actually run — never an invented figure).
 */
export function toHomePromoTile(id: string, content: HomePromoContent, figures: DealFigures | null): HomePromoTileItem {
  const live = content.liveFigures && figures && figures.promoCount > 0 ? figures : null;
  return {
    id,
    theme: content.theme,
    colors: content.colors,
    badgeLabel: content.badgeLabel,
    eyebrow: content.eyebrow ?? undefined,
    title: live ? "Jusqu'à" : content.title,
    highlight: live ? `-${live.maxDiscountPercent}%` : (content.highlight ?? undefined),
    description: live ? `${live.promoCount} produit${live.promoCount > 1 ? "s" : ""} en promotion dans vos épiceries` : (content.description ?? undefined),
    tag: content.tag ?? undefined,
    href: content.ctaEnabled ? content.href : undefined,
    ctaLabel: content.ctaLabel,
    media: content.imageUrl ? { src: content.imageUrl, alt: content.imageAlt ?? "" } : undefined,
    design: content.design ?? undefined,
    shape: { top: content.shapeTop ?? undefined, value: content.shapeValue ?? undefined, bottom: content.shapeBottom ?? undefined },
  };
}

export function toHomePromoTiles(promos: PublicHomePromo[], figures: DealFigures | null): HomePromoTileItem[] {
  return promos.map((promo) => toHomePromoTile(promo.id, promo.content, figures));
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
    href: content.ctaEnabled ? content.href : undefined,
    ctaLabel: content.ctaLabel,
    media: content.imageUrl ? { src: content.imageUrl, alt: content.imageAlt ?? "" } : undefined,
  };
}

export function toPromoSectionItems(promos: PublicHomePromo[], figures: DealFigures | null): PromoSectionItem[] {
  return promos.map((promo) => toPromoSectionItem(promo.id, promo.content, figures));
}
