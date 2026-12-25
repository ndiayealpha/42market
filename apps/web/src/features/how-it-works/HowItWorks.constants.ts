import type { PlatformRules } from "@42markets/contracts";

import type { IconName } from "@/src/components/atoms/Icon/Icon";

export interface HowItWorksStep {
  number: string;
  icon: IconName;
  title: string;
  description: string;
  confirmationLabel: string;
}

/**
 * The 4-step journey — static marketing copy, so a typed config rather than a domain/repository round-trip. Each line is written from
 * what the app does: the radius picker (LocationPickerDialog), the shop's own catalog and stock, the checkout's pickup slots + express
 * option (platform rules) with on-site or card payment, the "prête" alert and the QR code / PIN handover.
 */
export function howItWorksSteps(
  rules: Pick<PlatformRules, "expressReadyMinutes">,
): HowItWorksStep[] {
  return [
    {
      number: "01",
      icon: "location",
      title: "Localisez votre quartier",
      description:
        "Entrez votre ville ou votre code postal pour découvrir les épiceries exotiques indépendantes autour de vous.",
      confirmationLabel: "Rayon de proximité personnalisé",
    },
    {
      number: "02",
      icon: "store",
      title: "Parcourez les vrais étals",
      description:
        "Explorez les nouveautés, les épices, tubercules et produits secs de chaque épicerie, aux prix fixés par l'épicier.",
      confirmationLabel: "Stock visible avant de commander",
    },
    {
      number: "03",
      icon: "swipe",
      title: "Réservez en Click & Collect",
      description: `Choisissez votre créneau : votre commerçant prépare votre commande pour l'heure choisie, ou en ${rules.expressReadyMinutes} minutes environ en express, aux heures d'ouverture. Retrait gratuit, paiement sur place ou par carte quand l'épicerie le propose.`,
      confirmationLabel: "Créneau de retrait au choix",
    },
    {
      number: "04",
      icon: "cooking",
      title: "Retirez et cuisinez vos souvenirs",
      description:
        "Vous êtes prévenu dès que c'est prêt. Passez en boutique, présentez votre QR code ou votre code PIN, échangez un sourire avec votre épicier et retrouvez le goût de chez vous.",
      confirmationLabel: "QR code ou code PIN au comptoir",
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
      "Vous payez vos produits à l'épicier de votre quartier : sur place au comptoir, ou par carte quand l'épicerie le propose. Rien n'est ajouté à votre note : 42 Markets se rémunère auprès des épiceries, jamais auprès de vous.",
  },
  {
    icon: "shield",
    eyebrowLabel: "Engagement 03",
    title: "Authenticité & information produit",
    description:
      "Chaque fiche produit affiche ce que l'épicerie communique : origine, conditionnement, allergènes et valeurs nutritionnelles quand ils sont renseignés. Quand une information manque, la fiche l'indique.",
  },
];
