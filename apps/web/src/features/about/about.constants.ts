import type { PlatformRules } from "@42markets/contracts";

export interface CountryChip {
  emoji: string;
  label: string;
  /** The origin value shops declare on their products when it differs from `label` ("RD Congo" for "RDC"). */
  origin?: string;
}

/**
 * Flag + name of the cultures this marketplace speaks to — a lookup table, not a claim: a chip is only shown when at least one
 * listed shop really sells a product of that origin (`originChips`), and it links to the épiceries filtered on that origin.
 */
export const COUNTRY_CHIPS: CountryChip[] = [
  { emoji: "🇸🇳", label: "Sénégal" },
  { emoji: "🇨🇮", label: "Côte d'Ivoire" },
  { emoji: "🇲🇱", label: "Mali" },
  { emoji: "🇨🇲", label: "Cameroun" },
  { emoji: "🇬🇳", label: "Guinée" },
  { emoji: "🇧🇯", label: "Bénin" },
  { emoji: "🇹🇬", label: "Togo" },
  { emoji: "🇳🇬", label: "Nigéria" },
  { emoji: "🇬🇭", label: "Ghana" },
  { emoji: "🇨🇩", label: "RDC", origin: "RD Congo" },
  { emoji: "🇨🇬", label: "Congo" },
  { emoji: "🇬🇦", label: "Gabon" },
  { emoji: "🇰🇪", label: "Kenya" },
  { emoji: "🇪🇹", label: "Éthiopie" },
  { emoji: "🇪🇬", label: "Égypte" },
  { emoji: "🇿🇦", label: "Afrique du Sud" },
  { emoji: "🇷🇼", label: "Rwanda" },
  { emoji: "🇭🇹", label: "Haïti" },
  { emoji: "🇲🇶", label: "Martinique" },
  { emoji: "🇬🇵", label: "Guadeloupe" },
  { emoji: "🇷🇪", label: "La Réunion" },
  { emoji: "🇲🇦", label: "Maroc" },
  { emoji: "🇩🇿", label: "Algérie" },
  { emoji: "🇹🇳", label: "Tunisie" },
  { emoji: "🇲🇬", label: "Madagascar" },
  { emoji: "🇲🇺", label: "Maurice" },
  { emoji: "🇱🇧", label: "Liban" },
  { emoji: "🇸🇾", label: "Syrie" },
  { emoji: "🇹🇷", label: "Turquie" },
  { emoji: "🇹🇭", label: "Thaïlande" },
  { emoji: "🇰🇭", label: "Cambodge" },
  { emoji: "🇱🇦", label: "Laos" },
  { emoji: "🇻🇳", label: "Vietnam" },
  { emoji: "🇵🇭", label: "Philippines" },
  { emoji: "🇮🇳", label: "Inde" },
  { emoji: "🇵🇰", label: "Pakistan" },
  { emoji: "🇧🇩", label: "Bangladesh" },
  { emoji: "🇯🇵", label: "Japon" },
  { emoji: "🇨🇳", label: "Chine" },
  { emoji: "🇲🇾", label: "Malaisie" },
  { emoji: "🇮🇩", label: "Indonésie" },
  { emoji: "🇱🇰", label: "Sri Lanka" },
  { emoji: "🇧🇷", label: "Brésil" },
  { emoji: "🇵🇹", label: "Portugal" },
  { emoji: "🇵🇪", label: "Pérou" },
  { emoji: "🇪🇸", label: "Espagne" },
  { emoji: "🇮🇹", label: "Italie" },
  { emoji: "🇨🇷", label: "Costa Rica" },
];

export interface OriginChip {
  emoji: string;
  label: string;
  /** The exact origin value to pass to the épiceries filter (`?origine=`). */
  origin: string;
}

/**
 * The chips to show: the origins the listed shops really carry (in the order given — most shops first), among the ones we have a flag
 * for. An origin with no flag (a region, a mistyped value) is skipped rather than shown bare.
 */
export function originChips(origins: readonly string[]): OriginChip[] {
  const byOrigin = new Map(COUNTRY_CHIPS.map((chip) => [chip.origin ?? chip.label, chip]));
  const chips: OriginChip[] = [];
  for (const origin of new Set(origins)) {
    const chip = byOrigin.get(origin);
    if (chip) chips.push({ emoji: chip.emoji, label: chip.label, origin });
  }
  return chips;
}

export interface AboutStat {
  value: string;
  label: string;
  description: string;
}

/**
 * The figures of the "Ce qui nous rassemble" band. Every one comes from a rule or from live data — nothing hand-typed:
 * - the shop count is what `GET /shops` returns (omitted while unknown or at zero, never a placeholder);
 * - the express time is the platform rule `expressReadyMinutes`;
 * - "0 €" is the free pickup with no service fee (PickupPassCard);
 * - "Réservé" is the stock reservation made when the order is placed (OrdersService.placeOrder).
 */
export function aboutStats(rules: Pick<PlatformRules, "expressReadyMinutes">, shopCount: number | null): AboutStat[] {
  const stats: AboutStat[] = [];
  if (shopCount !== null && shopCount > 0) {
    stats.push({
      value: String(shopCount),
      label: shopCount === 1 ? "Épicerie partenaire" : "Épiceries partenaires",
      description: "Commerces indépendants référencés sur 42 Markets, après vérification de leur dossier par l'équipe.",
    });
  }
  stats.push(
    {
      value: "0 €",
      label: "Frais de retrait",
      description: "Retrait gratuit et aucun frais de service : vous payez le prix fixé par l'épicier.",
    },
    {
      value: `${rules.expressReadyMinutes} min`,
      label: "Retrait express",
      description: `Quand l'épicerie est ouverte, une commande express est prête en ${rules.expressReadyMinutes} minutes environ.`,
    },
    {
      value: "Réservé",
      label: "Votre stock",
      description: "Les produits sont mis de côté dès la commande : ils vous attendent au comptoir.",
    }
  );
  return stats;
}
