import type { PlatformRules } from "@42markets/contracts";

import { routes } from "@/src/lib/routing/routes";

import type {
  FooterBrandConfig,
  FooterLinkGroupConfig,
  LegalLink,
  TrustItemConfig,
} from "./Footer.types";

/** Config-driven footer content — every link below resolves to a real route or anchor, no placeholders. */
export function trustItems(
  rules: Pick<PlatformRules, "pickupLeadMinutes" | "expressReadyMinutes">,
): TrustItemConfig[] {
  return [
    // Pickup timings are the platform rules the checkout enforces (edited by the team in the admin space).
    {
      icon: "clock",
      title: "Click & Collect gratuit",
      description: `Créneaux dès ${rules.pickupLeadMinutes} min, express en ${rules.expressReadyMinutes} min`,
    },
    {
      icon: "shield",
      title: "Origine des produits",
      description: "Indiquée par l'épicier sur chaque fiche",
    },
    {
      icon: "store",
      title: "Soutien au commerce local",
      description: "Circuit court et épiceries indépendantes",
    },
  ];
}

export const FOOTER_BRAND: FooterBrandConfig = {
  description:
    "Marketplace dédiée aux épiceries exotiques indépendantes et produits du monde. Connectez vos envies culinaires au savoir-faire de nos commerçants.",
  address: "42 Cours Fauriel, 42100 Saint-Étienne",
};

export const DISCOVER_LINKS: FooterLinkGroupConfig = {
  title: "Découvrir",
  links: [
    { label: "À propos de 42 markets", href: routes.main.about },
    { label: "Comment ça marche", href: routes.main.howItWorks },
    { label: "Nouveautés", href: routes.main.newArrivals, tag: "Frais" },
    { label: "Promotions", href: routes.main.bonsPlans },
  ],
};

export const SUPPORT_LINKS: FooterLinkGroupConfig = {
  title: "Aide & Support",
  links: [
    { label: "FAQ clients", href: routes.main.faq },
    { label: "Contactez-nous", href: routes.main.contact },
  ],
};

export const MERCHANT_LINKS: FooterLinkGroupConfig = {
  title: "Commerçants",
  links: [
    { label: "Ouvrir une boutique", href: routes.main.merchantOnboarding },
    {
      label: "Charte qualité",
      href: `${routes.main.merchantOnboarding}#charte-qualite`,
    },
    {
      label: "FAQ épiciers exotiques",
      href: `${routes.main.merchantOnboarding}#faq`,
    },
  ],
};

export const LEGAL_LINKS: LegalLink[] = [
  { label: "Mentions Légales", href: routes.main.legalNotice },
  { label: "Politique de Confidentialité", href: routes.main.privacyPolicy },
  { label: "CGU / CGV", href: routes.main.termsOfSale },
  { label: "Médiation & Rétractation", href: routes.main.mediation },
  { label: "Gestion des Cookies", href: `${routes.main.privacyPolicy}#cookies` },
  { label: "Informations alimentaires", href: routes.main.foodInformation },
  { label: "Conditions vendeurs", href: routes.main.sellerTerms },
];

// ── Desktop footer (Figma "Nouveau Footer") ─────────────────────────────────

/** Brand blurb + address, one paragraph as in the mockup. */
export const FOOTER_DESKTOP_BLURB = `Marketplace dédiée aux épiceries exotiques indépendantes et produits du monde. ${FOOTER_BRAND.address}.`;

export const FOOTER_DESKTOP_COLUMNS: Array<{ title: string; links: Array<{ label: string; href: string; emphasis?: boolean }> }> = [
  {
    title: "Découvrir",
    links: [
      { label: "À propos de 42 markets", href: routes.main.about },
      { label: "Comment ça marche", href: routes.main.howItWorks },
      { label: "Nouveautés & Bons plans", href: routes.main.bonsPlans },
    ],
  },
  {
    title: "Commerçants & Aide",
    links: [
      { label: "Ouvrir une boutique", href: routes.main.merchantOnboarding, emphasis: true },
      { label: "FAQ clients & Charte qualité", href: routes.main.faq },
      { label: "Contactez-nous", href: routes.main.contact },
    ],
  },
];

/** The copyright bar's short labels (same pages as `LEGAL_LINKS`). */
export const FOOTER_DESKTOP_LEGAL_LINKS: LegalLink[] = [
  { label: "Mentions Légales", href: routes.main.legalNotice },
  { label: "Confidentialité", href: routes.main.privacyPolicy },
  { label: "CGV", href: routes.main.termsOfSale },
  { label: "Rétractation", href: routes.main.mediation },
  { label: "Cookies", href: `${routes.main.privacyPolicy}#cookies` },
  { label: "Allergènes", href: routes.main.foodInformation },
  { label: "Vendeurs", href: routes.main.sellerTerms },
];
