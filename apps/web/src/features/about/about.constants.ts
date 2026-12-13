import type { PlatformRules } from "@42markets/contracts";

export interface CountryChip {
  emoji: string;
  label: string;
}

/** Decorative brand content (the diaspora this marketplace serves), not a filterable facet — no store in this app carries an "origin country" field, so these chips link generically to the épiceries listing rather than claiming a per-country filter that doesn't exist. */
export const FEATURED_COUNTRIES: CountryChip[] = [
  { emoji: "🇸🇳", label: "Sénégal" },
  { emoji: "🇨🇮", label: "Côte d'Ivoire" },
  { emoji: "🇲🇱", label: "Mali" },
  { emoji: "🇨🇲", label: "Cameroun" },
  { emoji: "🇬🇳", label: "Guinée" },
  { emoji: "🇧🇯", label: "Bénin" },
  { emoji: "🇹🇬", label: "Togo" },
  { emoji: "🇳🇬", label: "Nigéria" },
  { emoji: "🇬🇭", label: "Ghana" },
  { emoji: "🇨🇩", label: "RDC" },
  { emoji: "🇨🇬", label: "Congo" },
  { emoji: "🇬🇦", label: "Gabon" },
  { emoji: "🇰🇪", label: "Kenya" },
  { emoji: "🇪🇹", label: "Éthiopie" },
  { emoji: "🇪🇬", label: "Égypte" },
];

/** Shown only after "Voir plus". */
export const MORE_COUNTRIES: CountryChip[] = [
  { emoji: "🇿🇦", label: "Afrique du Sud" },
  { emoji: "🇷🇼", label: "Rwanda" },
  { emoji: "🇭🇹", label: "Haïti" },
  { emoji: "🇲🇶", label: "Martinique" },
  { emoji: "🇬🇵", label: "Guadeloupe" },
  { emoji: "🇲🇦", label: "Maroc" },
  { emoji: "🇩🇿", label: "Algérie" },
  { emoji: "🇹🇳", label: "Tunisie" },
  { emoji: "🇲🇬", label: "Madagascar" },
  { emoji: "🇲🇺", label: "Maurice" },
  { emoji: "🇱🇧", label: "Liban" },
  { emoji: "🇸🇾", label: "Syrie" },
  { emoji: "🇹🇭", label: "Thaïlande" },
  { emoji: "🇰🇭", label: "Cambodge" },
  { emoji: "🇱🇦", label: "Laos" },
  { emoji: "🇵🇭", label: "Philippines" },
  { emoji: "🇮🇳", label: "Inde" },
  { emoji: "🇵🇰", label: "Pakistan" },
  { emoji: "🇧🇩", label: "Bangladesh" },
  { emoji: "🇯🇵", label: "Japon" },
  { emoji: "🇨🇳", label: "Chine" },
  { emoji: "🇲🇾", label: "Malaisie" },
  { emoji: "🇮🇩", label: "Indonésie" },
  { emoji: "🇱🇰", label: "Sri Lanka" },
];

export interface AboutStat {
  value: string;
  label: string;
  description: string;
}

export function aboutStats(
  rules: Pick<PlatformRules, "expressReadyMinutes">,
): AboutStat[] {
  return [
    // How the service works today (the platform rules + ORDER_EXPIRY_GRACE_HOURS in @42markets/contracts) — no invented audience figures.
    {
      value: "0 €",
      label: "Frais de retrait",
      description:
        "Le Click & Collect est gratuit : vous réglez vos produits directement à l'épicerie, au retrait.",
    },
    {
      value: `${rules.expressReadyMinutes} min`,
      label: "Retrait express",
      description: `Quand l'épicerie est ouverte, une commande express est prête en ${rules.expressReadyMinutes} minutes environ.`,
    },
    {
      value: "Réservé",
      label: "Votre stock",
      description:
        "Les produits sont mis de côté dès la commande : ils vous attendent au comptoir.",
    },
    {
      value: "24 h",
      label: "De marge",
      description:
        "Un imprévu ? Votre commande reste gardée 24 h après la fin de votre créneau.",
    },
  ];
}
