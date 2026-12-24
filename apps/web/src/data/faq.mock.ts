import type { FaqItem } from "@/src/domain/faq";
import { routes } from "@/src/lib/routing/routes";

export const FAQ_ITEMS: FaqItem[] = [
  // Only what the app really does today — no supplier, delay or service promise it can't back.
  {
    id: "faq-1",
    slug: "nouveaux-arrivages",
    category: "produits",
    order: 1,
    question: "Comment savoir quels produits viennent d'arriver dans mon épicerie ?",
    answer:
      "Chaque épicerie partenaire ajoute elle-même ses nouveaux produits. Ils apparaissent sur la page « Nouveautés », classés par épicerie.",
    relatedLink: { label: "Voir les nouveautés", href: routes.main.newArrivals },
  },
  {
    id: "faq-2",
    slug: "annuler-commande",
    category: "commandes",
    order: 2,
    question: "Puis-je annuler ma commande ?",
    answer:
      "Oui, depuis le détail de votre commande, tant que l'épicerie n'a pas commencé à la préparer. Une fois la préparation lancée, contactez directement l'épicerie.",
  },
  {
    id: "faq-3",
    slug: "paiement-au-retrait",
    category: "paiement",
    order: 3,
    question: "Comment se passe le paiement ?",
    answer:
      "Au moment de commander, vous choisissez de régler sur place, directement au commerçant à la remise des courses. Quand le paiement par carte en ligne est proposé, votre carte est seulement autorisée à la commande : seuls les articles remis sont débités au retrait.",
  },
  {
    id: "faq-4",
    slug: "services-en-boutique",
    category: "services",
    order: 4,
    question: "Mon épicerie propose-t-elle les transferts d'argent ou l'envoi de colis ?",
    answer:
      "Cela dépend de chaque épicerie. Les services qu'elle propose (transfert d'argent, point relais colis, envoi de colis, boucherie halal, cosmétiques) sont indiqués sur sa fiche et peuvent servir de filtre dans la liste des épiceries.",
    relatedLink: { label: "Voir les épiceries partenaires", href: routes.main.epiceries },
  },
  {
    id: "faq-5",
    slug: "article-manquant",
    category: "commandes",
    order: 5,
    question: "Que se passe-t-il si un article manque au moment du retrait ?",
    answer:
      "L'épicerie signale les articles qu'elle n'a pas pu préparer. Ils ne vous sont pas facturés : vous ne payez que ce qui vous est remis.",
  },
];
