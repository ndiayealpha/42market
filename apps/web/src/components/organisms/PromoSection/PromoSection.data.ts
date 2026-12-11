import type { PromoCardProps } from "@/src/components/organisms/PromoCard/PromoCard";

export interface PromoItem extends PromoCardProps {
  id: string;
}

/**
 * The home page's editorial banners. Their wording stays general on
 * purpose: no price, percentage, date or count is written here — those
 * would be invented. Real figures (how many promos run, the best real
 * discount) are computed from live products by the caller
 * (`withLiveDealFigures`), and every banner lands on a real page of real
 * products (`/main/bons-plans`, `?remise=N` = at least N% off, or
 * `/main/nouveaux-arrivages`).
 *
 * The photos are stand-ins from the app's own assets (no sourced
 * campaign photography yet).
 */
export const PROMO_ITEMS: PromoItem[] = [
  {
    id: "bons-plans",
    layout: "media-framed",
    theme: "ciel",
    width: 600,
    badge: { label: "Bons plans de vos épiceries" },
    title: "Promotions en cours",
    description: "Arrivages frais & épicerie du monde, à prix réduit",
    tag: "Click & Collect gratuit",
    href: "/main/bons-plans",
    ctaLabel: "Voir les promotions en cours",
    media: { src: "/login-info-thumbnail.jpg", alt: "Étal de fruits et légumes frais", ratio: "4/3" },
  },
  {
    id: "nouveaux-arrivages",
    layout: "text",
    theme: "bordeaux",
    width: 560,
    glow: true,
    badge: { label: "Nouveaux arrivages", icon: "zap" },
    title: "Tout juste arrivé",
    description: "Les produits ajoutés ces derniers jours par vos épiceries.",
    tag: "Quantités limitées au stock en rayon",
    href: "/main/nouveaux-arrivages",
    ctaLabel: "Voir les nouveaux arrivages",
  },
  {
    id: "anti-gaspi",
    layout: "text",
    theme: "pierre",
    badge: { label: "Anti-gaspi", icon: "leaf" },
    title: "Dates courtes à prix réduit",
    description: "Sauvez de bons produits avant leur date, au comptoir de vos commerçants.",
    tag: "Promotions des épiceries",
    href: "/main/bons-plans",
    ctaLabel: "Voir les produits anti-gaspi",
  },
];

/** Real figures for the banners: the promo count and the best running discount (null when unknown/none). */
export function withLiveDealFigures(items: PromoItem[], figures: { promoCount: number; maxDiscountPercent: number } | null): PromoItem[] {
  if (!figures || figures.promoCount === 0) return items;
  return items.map((item) =>
    item.id === "bons-plans"
      ? {
          ...item,
          title: "Jusqu'à",
          highlight: `-${figures.maxDiscountPercent}%`,
          description: `${figures.promoCount} produit${figures.promoCount > 1 ? "s" : ""} en promotion dans vos épiceries`,
        }
      : item
  );
}

export const PROMO_SECTION_CONTENT = {
  kicker: "Bons plans du quartier & Arrivages",
  title: "Offres en cours & Arrivages",
  seeAll: { label: "Voir tout", href: "/main/bons-plans" },
  hint: "Glissez horizontalement pour parcourir les bannières promotionnelles",
};
