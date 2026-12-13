import type { HomePromoContent, HomePromoLayout, PublicHomePromo } from "@42markets/contracts";

import type { PromoSectionItem } from "@/src/components/organisms/PromoSection/PromoSection";

/** Real figures from live products: how many promos run, and the best running discount. */
export interface DealFigures {
  promoCount: number;
  maxDiscountPercent: number;
}

/** One width per layout, so the single-row rail stays even whatever the team creates. */
const CARD_WIDTH: Record<HomePromoLayout, number> = { "media-framed": 600, "media-bleed": 600, text: 560 };

export const HOME_PROMO_HINT = "Glissez horizontalement pour parcourir les bannières promotionnelles";

/**
 * A promo configured in the admin space → the PromoCard that shows it.
 * "Bons plans" with live figures swaps its typed title for real numbers
 * (only when promos actually run — never an invented figure).
 */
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
