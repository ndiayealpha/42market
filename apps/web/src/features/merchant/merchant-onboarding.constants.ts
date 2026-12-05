import type { FaqItem } from "@/src/domain/faq";

export interface MerchantStep {
  number: string;
  icon: "archive" | "store" | "basket";
  title: string;
  description: string;
  bullet: string;
}

export const MERCHANT_STEPS: MerchantStep[] = [
  {
    number: "01",
    icon: "archive",
    title: "Demande & Kbis",
    description: "Remplissez le formulaire et joignez votre Kbis. Notre équipe vérifie votre dossier, puis met votre épicerie en ligne.",
    bullet: "Réponse par e-mail, avec le motif en cas de refus",
  },
  {
    number: "02",
    icon: "store",
    title: "Votre rayon en ligne",
    description: "Ajoutez vos produits (igname, plantain, attiéké, gombo, arachides…) avec leur photo, leur rayon, leur prix et votre stock, depuis votre téléphone.",
    bullet: "Photos prises directement depuis votre téléphone",
  },
  {
    number: "03",
    icon: "basket",
    title: "Commandes Click & Collect",
    description: "Chaque nouvelle commande vous est signalée dans votre espace épicier et par e-mail. Le client vient retirer son sac au comptoir et vous paie directement en boutique.",
    bullet: "Remise sécurisée par code de retrait à 6 chiffres",
  },
];

export interface MerchantDemoFeature {
  icon: "sliders" | "zap" | "tag" | "credit-card";
  title: string;
  description: string;
  tag: string;
}

export const MERCHANT_DEMO_FEATURES: MerchantDemoFeature[] = [
  { icon: "sliders", title: "Stock en 1 Clic", description: "Ajustez les quantités ou marquez « Rupture » d'une simple pression de carton de bananes plantain par exemple.", tag: "Depuis votre téléphone" },
  { icon: "zap", title: "Ventes Flash & Fraîcheur", description: "Proposez les mangues mûres à prix cassé pour un tarif préférentiel et zéro perte en fin de semaine.", tag: "Remise en un geste" },
  { icon: "tag", title: "Promotions & Dates Courtes", description: "Organisez vos ventes rapidement, valorisez vos dates courtes et écoutez vos données pour un étal zéro gaspillage.", tag: "Anti-gaspillage" },
  { icon: "credit-card", title: "Tableau de bord", description: "Suivez en direct les commandes à préparer, le chiffre d'affaires du jour et vos produits en stock bas.", tag: "Chiffres du jour" },
];

export interface MerchantTrustItem {
  icon: "shield" | "lock" | "credit-card" | "store";
  title: string;
  description: string;
  footnote: string;
}

export const MERCHANT_TRUST_ITEMS: MerchantTrustItem[] = [
  {
    icon: "shield",
    title: "Fraîcheur & sélection à la source",
    description: "Contrôle rigoureux de chaque arrivage : feuilles fermes fraîches, régimes de bananes plantain calibrés et herbes aromatiques (ndolé, feuilles de manioc) conservées selon les normes produits.",
    footnote: "Tri qualitatif et mise à l'écart des articles dépréciés",
  },
  {
    icon: "lock",
    title: "Traçabilité DGCCRF & Allergènes",
    description: "Tous les produits importés disposent d'un étiquetage en français mentionnant la date limite optimale (DLUO), l'origine géographique certifiée et les allergènes éventuels (arachide, sésame, poisson).",
    footnote: "Étiquetage en français obligatoire",
  },
  {
    icon: "credit-card",
    title: "Prix transparents",
    description: "Le client paie au retrait le prix affiché sur sa commande. Un article que vous n'avez pas pu préparer est retiré de la commande et ne lui est pas facturé.",
    footnote: "Articles indisponibles jamais facturés",
  },
  {
    icon: "store",
    title: "Accueil fraternel au comptoir",
    description: "Le retrait de la commande n'est pas un acte anonyme : sac kraft soigné, salutation bienveillante et petit mot d'échange qui fait la noblesse des épiceries de quartier.",
    footnote: "Fidélisation durable des familles locales",
  },
];

export const MERCHANT_FAQ_ITEMS: FaqItem[] = [
  {
    id: "merchant-faq-1",
    slug: "ordinateur-requis",
    category: "merchant",
    order: 1,
    question: "Ai-je besoin d'un ordinateur pour traiter mes commandes ?",
    answer: "Non, absolument pas ! Votre smartphone habituel (Android ou iPhone) suffit largement. Chaque nouvelle commande s'affiche dans votre espace épicier et vous est aussi envoyée par e-mail ; le détail de la commande reste consultable depuis votre écran, directement en boutique.",
  },
  {
    id: "merchant-faq-2",
    slug: "calcul-commissions",
    category: "merchant",
    order: 2,
    question: "Comment suis-je payé ?",
    answer: "Directement par vos clients : ils règlent leur commande en boutique, au moment du retrait. Aucun paiement ne transite par 42 Markets aujourd'hui. Les conditions commerciales du service vous sont présentées lors de l'étude de votre dossier.",
  },
  {
    id: "merchant-faq-3",
    slug: "produit-vendu-au-magasin",
    category: "merchant",
    order: 3,
    question: "Que faire si un produit commandé vient d'être vendu au magasin ?",
    answer: "Pendant la préparation, marquez l'article comme indisponible d'un simple clic : il est retiré de la commande, le client ne le paie pas et le montant est recalculé. Si plus rien n'est disponible, vous pouvez refuser la commande : le client est prévenu avec le motif.",
  },
  {
    id: "merchant-faq-4",
    slug: "clients-habituels-comptoir",
    category: "merchant",
    order: 4,
    question: "Puis-je continuer à servir mes clients habituels au comptoir en toute indépendance ?",
    answer: "Bien entendu ! 42 Markets est un canal complémentaire de chiffre d'affaires. Vous gardez la totale maîtrise de vos prix de vente, de vos horaires d'ouverture et de votre gestion quotidienne.",
  },
];
