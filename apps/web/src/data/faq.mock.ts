import { ORDER_EXPIRY_GRACE_HOURS, PICKUP_REMINDER_LEAD_MINUTES, type PlatformRules } from "@42markets/contracts";

import type { FaqItem } from "@/src/domain/faq";
import { routes } from "@/src/lib/routing/routes";

export type FaqRules = Pick<PlatformRules, "pickupLeadMinutes" | "expressReadyMinutes" | "acceptanceMinutes">;

/**
 * Only what the platform really does today — every answer is written from the
 * code that enforces it (apps/api order lifecycle, payments, platform rules,
 * FEATURE_FLAGS), never from marketing copy. Delays come from the platform
 * rules the admin team edits (`PlatformRules`) and from the shared contract
 * constants, so no number is hand-typed here and an answer can't drift from
 * what the checkout actually does. No supplier, delay, partnership or service
 * promise the app can't back.
 */
export function buildFaqItems(rules: FaqRules): FaqItem[] {
  return [
    {
      id: "faq-1",
      slug: "nouveaux-arrivages",
      category: "produits",
      order: 1,
      question: "D'où viennent les produits et à quel rythme arrivent-ils ?",
      answer:
        "42 Markets est une place de marché : ce sont les épiceries indépendantes qui s'approvisionnent et qui mettent en ligne les produits qu'elles ont en rayon. Nous ne choisissons ni fournisseur ni calendrier d'arrivage, le rythme dépend donc de chaque épicerie. Dès qu'une épicerie ajoute un produit, il apparaît pendant 14 jours sur la page « Nouveautés », classé par épicerie.",
      relatedLink: { label: "Voir les nouveautés", href: routes.main.newArrivals },
    },
    {
      id: "faq-2",
      slug: "recettes",
      category: "produits",
      order: 2,
      question: "Comment fonctionnent les recettes et le panier recette ?",
      answer:
        "Chaque recette liste ses ingrédients. Ceux que des épiceries ont en stock sont reliés à leurs vrais produits, au prix et au stock du moment. Vous choisissez l'épicerie (par défaut celle qui couvre le plus d'ingrédients), vous décochez ce que vous avez déjà, puis vous ajoutez le tout à votre cabas. Il n'y a pas de substitution automatique : un ingrédient absent de cette épicerie reste à chercher dans les catalogues, et certaines recettes proposent une astuce de remplacement. Une fois connecté, vous pouvez aussi mettre une recette en favori et donner votre avis.",
      relatedLink: { label: "Voir les recettes", href: routes.main.recipes },
    },
    {
      id: "faq-3",
      slug: "paiement-au-retrait",
      category: "paiement",
      order: 3,
      question: "Comment payer ? Puis-je régler en espèces au magasin ?",
      answer:
        "Oui. À la commande, vous choisissez de régler sur place, directement au commerçant à la remise de vos courses (espèces ou CB). Quand l'épicerie propose le paiement par carte en ligne, votre carte est seulement autorisée à la commande (paiement sécurisé Stripe) et seuls les articles remis sont débités au retrait. Le retrait est gratuit : aucun frais de service n'est ajouté au prix fixé par l'épicier.",
    },
    {
      id: "faq-4",
      slug: "services-en-boutique",
      category: "services",
      order: 4,
      question: "Mon épicerie propose-t-elle les transferts d'argent ou l'envoi de colis ?",
      answer:
        "Cela dépend de chaque épicerie. Les services qu'elle déclare (Relais Colis, transfert d'argent, envoi de colis, boucherie halal, cosmétiques) sont indiqués sur sa fiche et servent de filtre dans la liste des épiceries. Ces services sont assurés en boutique par l'épicerie elle-même : on ne les commande pas sur 42 Markets.",
      relatedLink: { label: "Voir les épiceries", href: routes.main.epiceries },
    },
    {
      id: "faq-5",
      slug: "article-manquant",
      category: "commandes",
      order: 5,
      question: "Que se passe-t-il si un article manque ou ne me convient pas ?",
      answer:
        "Pendant la préparation, l'épicerie signale les articles qu'elle ne peut pas vous remettre et vous en êtes prévenu (alerte et e-mail). Ils ne vous sont pas facturés : vous ne payez que ce qui vous est remis. Si plus rien n'est disponible, l'épicerie peut refuser la commande et vous n'avez rien à payer. Au comptoir, la remise se fait en main propre : vérifiez vos produits avec l'épicier avant de les récupérer. Pour tout problème, parlez-en à l'épicerie ou écrivez-nous.",
      relatedLink: { label: "Signaler un problème", href: `${routes.main.contact}?motif=probleme` },
    },
    {
      id: "faq-6",
      slug: "delai-de-retrait",
      category: "commandes",
      order: 6,
      question: "Au bout de combien de temps ma commande est-elle prête ?",
      answer: `Vous choisissez un créneau de retrait à la commande, dans les horaires d'ouverture de l'épicerie : le premier commence au moins ${rules.pickupLeadMinutes} min après la commande. Quand l'épicerie est ouverte, l'option express prépare votre commande en ${rules.expressReadyMinutes} min environ. L'épicerie dispose de ${rules.acceptanceMinutes} min d'ouverture pour accepter votre commande, sinon elle est annulée automatiquement et rien n'est débité. Ces délais sont ceux de la plateforme ; ceux affichés au moment de commander font foi.`,
    },
    {
      id: "faq-7",
      slug: "retirer-ma-commande",
      category: "commandes",
      order: 7,
      question: "Comment retirer ma commande ?",
      answer: `Vous êtes prévenu dès que l'épicerie a préparé votre commande (alerte dans l'application et e-mail). Au comptoir, présentez le QR code de votre commande ou donnez votre code PIN à 6 chiffres : l'épicier valide la remise. Si vous ne l'avez pas encore retirée, un rappel vous est envoyé ${PICKUP_REMINDER_LEAD_MINUTES} min avant la fin de votre créneau.`,
    },
    {
      id: "faq-8",
      slug: "annuler-commande",
      category: "commandes",
      order: 8,
      question: "Puis-je annuler ma commande ?",
      answer:
        "Oui, depuis le détail de votre commande, tant que l'épicerie ne l'a pas acceptée. L'annulation remet les articles en rayon et ne vous coûte rien : si vous aviez choisi la carte, l'autorisation est levée. Une fois la commande acceptée, contactez directement l'épicerie.",
    },
    {
      id: "faq-9",
      slug: "commande-non-retiree",
      category: "commandes",
      order: 9,
      question: "Que se passe-t-il si je ne viens pas retirer ma commande ?",
      answer: `L'épicerie garde votre commande jusqu'à ${ORDER_EXPIRY_GRACE_HOURS} h après la fin de votre créneau. Passé ce délai, elle est annulée automatiquement : les produits sont remis en rayon, vous en êtes informé par e-mail et, si vous aviez choisi la carte, l'autorisation est levée sans rien débiter. Un imprévu ? Contactez l'épicerie avant la fin de votre créneau.`,
    },
    {
      id: "faq-10",
      slug: "livraison-a-domicile",
      category: "commandes",
      order: 10,
      question: "Livrez-vous à domicile ?",
      answer:
        "Non. 42 Markets fonctionne uniquement en Click & Collect : vous commandez en ligne et vous retirez votre commande à l'épicerie. La livraison à domicile n'est pas proposée et aucune date de lancement n'est annoncée.",
    },
    {
      id: "faq-11",
      slug: "villes-disponibles",
      category: "services",
      order: 11,
      question: "Dans quelles villes 42 Markets est-il disponible ?",
      answer:
        "42 Markets se déploie ville par ville, en commençant par Saint-Étienne. Indiquez votre ville ou votre code postal dans la barre du haut : la liste des épiceries s'adapte à votre position et au rayon choisi. Si aucune épicerie n'est encore proche de chez vous, vous pouvez laisser votre e-mail pour être prévenu quand une épicerie ouvre près de chez vous.",
      relatedLink: { label: "Voir les épiceries", href: routes.main.epiceries },
    },
    {
      id: "faq-12",
      slug: "favoris-et-alertes",
      category: "compte",
      order: 12,
      question: "À quoi servent les favoris et les alertes ?",
      answer:
        "Le cœur enregistre des produits, des épiceries et des recettes dans vos Favoris. Les alertes (page Alertes) vous tiennent au courant de vos commandes : acceptée, prête, rappel de retrait, article indisponible, annulation. Elles relaient aussi les ventes flash anti-gaspi des épiceries que vous avez mises en favoris. Vous réglez les alertes navigateur et e-mail depuis votre compte.",
      relatedLink: { label: "Voir mes alertes", href: routes.main.notifications },
    },
    {
      id: "faq-13",
      slug: "recommander-une-epicerie",
      category: "compte",
      order: 13,
      question: "Mon épicerie de quartier n'est pas sur 42 Markets, que faire ?",
      answer:
        "Recommandez-la depuis la page « Recommander une épicerie de quartier » : indiquez son nom et son quartier, et laissez votre e-mail si vous voulez être prévenu quand elle nous rejoint. Aucun compte n'est nécessaire.",
      relatedLink: { label: "Recommander une épicerie", href: routes.main.recommendStore },
    },
    {
      id: "faq-14",
      slug: "espace-commercant",
      category: "commercants",
      order: 14,
      question: "Je suis épicier : comment rejoindre 42 Markets ?",
      answer:
        "Remplissez le formulaire d'inscription en joignant votre Kbis. Notre équipe vérifie votre dossier puis met votre épicerie en ligne ; vous êtes prévenu par e-mail, avec le motif en cas de refus. Depuis votre espace épicier, vous gérez votre catalogue (produits, photos, prix, stock), vos promotions et vos commandes Click & Collect.",
      relatedLink: { label: "Inscrire mon épicerie", href: routes.main.merchantOnboarding },
    },
  ];
}
