import type { PlatformRules } from "@42markets/contracts";

import type { IconName } from "@/src/components/atoms/Icon/Icon";

export interface HowItWorksStep {
  number: string;
  icon: IconName;
  title: string;
  description: string;
  confirmationLabel: string;
}

/** The 4-step journey — static marketing copy, no business logic, so a typed config rather than a domain/repository round-trip. */
export function howItWorksSteps(
  rules: Pick<PlatformRules, "expressReadyMinutes">,
): HowItWorksStep[] {
  return [
    {
      number: "01",
      icon: "location",
      title: "Localisez votre quartier",
      description:
        "Entrez votre ville ou code postal pour découvrir les épiceries exotiques indépendantes et authentiques autour de vous.",
      confirmationLabel: "Rayon de proximité personnalisé",
    },
    {
      number: "02",
      icon: "store",
      title: "Parcourez les vrais étals",
      description:
        "Explorez les arrivages frais du jour, les épices rares, tubercules et produits secs aux prix réels du magasin.",
      confirmationLabel: "Stocks synchronisés en direct",
    },
    {
      number: "03",
      icon: "swipe",
      title: "Réservez en Click & Collect",
      description: `Votre commerçant prépare votre commande pour le créneau choisi — ou en ${rules.expressReadyMinutes} minutes environ en express, aux heures d'ouverture. Retrait gratuit, paiement sur place.`,
      confirmationLabel: "Préparation soignée & rapide",
    },
    {
      number: "04",
      icon: "cooking",
      title: "Retirez et cuisinez vos souvenirs",
      description:
        "Passez en boutique, échangez un sourire chaleureux avec votre épicier et retrouvez sans attendre le goût authentique de chez vous.",
      confirmationLabel: "Retrait sans file d'attente",
    },
  ];
}

export interface HowItWorksValue {
  icon: IconName;
  eyebrowLabel: string;
  title: string;
  description: string;
}

export const HOW_IT_WORKS_VALUES: HowItWorksValue[] = [
  {
    icon: "tag",
    eyebrowLabel: "Engagement 01",
    title: "Prix justes & transparence totale",
    description:
      "Vous payez le prix fixé par l'épicier et affiché sur votre commande, sans frais de service ni frais de retrait. Un article indisponible ne vous est jamais facturé.",
  },
  {
    icon: "store",
    eyebrowLabel: "Engagement 02",
    title: "Soutien direct aux indépendants",
    description:
      "Vous réglez vos achats directement à l'épicier de votre quartier, au comptoir, au moment du retrait. Nous mettons son stock en ligne pour que vous sachiez avant de vous déplacer.",
  },
  {
    icon: "shield",
    eyebrowLabel: "Engagement 03",
    title: "Authenticité & traçabilité",
    description:
      "Des produits récoltés et préparés selon les méthodes traditionnelles, préservant la fraîcheur, les arômes d'origine et la richesse nutritive.",
  },
];
