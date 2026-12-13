import type { PromoCardProps } from "@/src/components/organisms/PromoCard/PromoCard";

export interface PromoItem extends PromoCardProps {
  id: string;
}

/**
 * Storybook fixtures only. The app never reads these: the home page's
 * banners are configured in the admin space and served by the API
 * (`GET /api/v1/home-promos`, see src/domain/home-promos.ts).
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

export const PROMO_SECTION_CONTENT = {
  kicker: "Bons plans du quartier & Arrivages",
  title: "Offres en cours & Arrivages",
  seeAll: { label: "Voir tout", href: "/main/bons-plans" },
  hint: "Glissez horizontalement pour parcourir les bannières promotionnelles",
};
