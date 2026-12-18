import { routes } from "@/src/lib/routing/routes";

import { PrintButton } from "../LegalActions";
import { LegalDocument, LegalLead, LegalLink, LegalMeta, LegalNote, LegalP, LegalQuote, LegalRule, LegalSection, LegalSubheading, LegalTerms, LegalTitle } from "../LegalDocument";

const SUMMARY = [
  { situation: "Pesée des tubercules et fruits", rule: "Empreinte bancaire initiale (+15%), ajustée au centime exact après pesée au stand par l'épicier.", basis: "Arrêté du 18 déc. 2014" },
  { situation: "Fruits mûrs, légumes, frais", rule: "Pas de rétractation de 14 jours (denrées périssables). Contrôle obligatoire lors du retrait.", basis: "Art. L.221-28 4° C. conso" },
  { situation: "Produits secs et cosmétiques", rule: "Délai classique de rétractation de 14 jours si le scellé reste intact (sauces, épices, soins).", basis: "Art. L.221-18 C. conso" },
  { situation: "Click et Collect non retiré", rule: "Conservation au froid jusqu'à la fermeture du jour. Au-delà, commande détruite sans remboursement.", basis: "Règles d'Hygiène CE" },
  { situation: "Sécurité du paiement", rule: "Fonds séquestrés via Stripe Connect jusqu'à validation de la remise de votre cabas.", basis: "DSP2 (UE 2015/2366)" },
];

/** Figma "Conditions Générales d'Utilisation & de Vente (CGU / CGV)". */
export function TermsOfSaleContent() {
  return (
    <LegalDocument title="CGU / CGV">
      <LegalMeta>
        <span className="rounded bg-mk-blush px-2 py-0.5 font-semibold tracking-wide text-foreground-strong uppercase">Version 1.0 MVP (2026)</span>
        <span aria-hidden>•</span>
        <span>Dernière mise à jour : 12 Mars 2026</span>
        <span aria-hidden>•</span>
        <span>Conforme Omnibus &amp; DSA (UE 2022/2065)</span>
      </LegalMeta>
      <LegalTitle>Conditions Générales d&apos;Utilisation &amp; de Vente (CGU / CGV)</LegalTitle>
      <LegalLead>Plateforme d&apos;intermédiation technique locale dédiée aux épiceries du monde, primeurs et artisans de quartier.</LegalLead>
      <div className="mt-5">
        <PrintButton label="Imprimer le contrat" />
      </div>
      <LegalRule />

      <LegalSection title="Préambule & Rôle de la Marketplace">
        <LegalP>
          <strong>42 Markets</strong> édite une plateforme technique d&apos;intermédiation locale. Cette infrastructure permet la mise en relation entre des consommateurs (« Acheteurs ») et des
          commerces alimentaires de quartier partenaires (« Vendeurs »).
        </LegalP>
        <LegalP>
          Sauf mention expresse et écrite, <strong>42 Markets n&apos;est pas le vendeur final des denrées alimentaires</strong>. Le contrat de vente portant sur les produits frais, racines,
          condiments, tubercules et épices est directement et exclusivement conclu entre vous et le commerçant indépendant sélectionné lors de votre commande.
        </LegalP>
      </LegalSection>
      <LegalRule />

      <LegalSection title="Synthèse des règles fondamentales">
        <LegalP className="text-muted-foreground">Aperçu rapide des dispositions applicables à vos achats sur le service 42 Markets :</LegalP>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-foreground-strong">
                <th scope="col" className="py-3 pr-4 font-semibold">Situation d&apos;achat</th>
                <th scope="col" className="py-3 pr-4 font-semibold">Règle appliquée sur 42 Markets</th>
                <th scope="col" className="py-3 font-semibold">Fondement Légal</th>
              </tr>
            </thead>
            <tbody>
              {SUMMARY.map((row) => (
                <tr key={row.situation} className="border-b border-border align-middle">
                  <th scope="row" className="w-[22%] py-3 pr-4 font-semibold text-foreground-strong">{row.situation}</th>
                  <td className="py-3 pr-4 text-foreground">{row.rule}</td>
                  <td className="w-[20%] py-3 text-muted-foreground">{row.basis}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </LegalSection>

      <LegalSection id="article-1" title="Article 1 — Objet et champ d'application">
        <LegalP>
          Les présentes Conditions Générales de Vente et d&apos;Utilisation régissent de manière exclusive l&apos;ensemble des relations contractuelles et techniques établies sur la plateforme
          42 Markets entre :
        </LegalP>
        <LegalTerms
          items={[
            { text: <>La société <strong>42 MARKETS</strong>, opératrice technique de la marketplace ;</> },
            { text: <>Tout utilisateur consommateur naviguant sur le site ou confirmant un cabas (l&apos;<strong>« Acheteur »</strong>) ;</> },
            { text: <>Les commerçants de détail indépendants (épiceries africaines, asiatiques, créoles, primeurs et artisans de bouche) référencés sur le service (les <strong>« Vendeurs »</strong>).</> },
          ]}
        />
        <LegalP>
          Toute validation définitive d&apos;une commande via le panier numérique implique l&apos;adhésion pleine, expresse et sans réserve de l&apos;Acheteur aux présentes conditions, ainsi
          qu&apos;aux règles sanitaires applicables au commerce de denrées alimentaires.
        </LegalP>
      </LegalSection>

      <LegalSection id="article-2" title="Article 2 — Rôle d'intermédiaire technique & Obligations DSA">
        <LegalP>
          En application du Règlement Européen sur les Services Numériques (<em>Digital Services Act - DSA, UE 2022/2065</em>) et de l&apos;article L. 111-7 du Code de la consommation, 42 Markets
          agit strictement en qualité d&apos;opérateur technique de plateforme en ligne.
        </LegalP>
        <LegalSubheading>2.1 Qualification juridique et relation bipartite</LegalSubheading>
        <LegalP>
          42 Markets met à disposition l&apos;annuaire, le moteur de recherche local, la présentation des catalogues et le routage des règlements. Le contrat de vente de denrées alimentaires est
          formé directement et exclusivement entre l&apos;Acheteur et le commerçant vendeur. Les garanties légales de conformité et des vices cachés incombent légalement et exclusivement au
          commerçant vendeur direct.
        </LegalP>
        <LegalQuote>
          <span className="text-xs italic">
            Point de contact unique DSA pour tout signalement de contenu non conforme ou réclamation d&apos;urgence : <LegalLink href="mailto:conformite@42markets.fr">conformite@42markets.fr</LegalLink>{" "}
            (délai de prise en charge moyen inférieur à 2 heures ouvrées).
          </span>
        </LegalQuote>
      </LegalSection>

      <LegalSection id="article-3" title="Article 3 — Commandes, Disponibilité & Gestion des Substituts">
        <LegalP>
          Les offres de produits demeurent valables tant qu&apos;elles sont affichées sur l&apos;interface, dans la limite des stocks physiques disponibles au stand au moment de la préparation du
          panier.
        </LegalP>
        <LegalSubheading>3.1 Protocole de substitution en cas de rupture</LegalSubheading>
        <LegalP>Si un ingrédient ou produit spécifique vient à manquer lors de la préparation (ex. variété de piment frais, marque d&apos;huile de palme, igname spécifique) :</LegalP>
        <LegalTerms
          indent={false}
          items={[
            { label: "Option par défaut", text: "Le commerçant substitue par un article de calibre et qualité strictement équivalents. Si le substitut est moins onéreux, le différentiel est remboursé à l'acheteur." },
            { label: "Refus express", text: "Si l'Acheteur a activé l'option « Pas de substitution », l'article manquant est retranché de la commande et son montant est automatiquement recrédité." },
            { label: "Sécurité allergènes", text: "Aucun produit contenant un allergène majeur additionnel (au sens du Règlement INCO n° 1169/2011) ne peut être proposé en substitution." },
          ]}
        />
      </LegalSection>

      <LegalSection id="article-4" title="Article 4 — Prix, Pesée réelle au kilo & Sécurisation Stripe">
        <LegalP>
          Les tarifs sont mentionnés Toutes Taxes Comprises (TTC) en euros. Les denrées vendues au poids variable (bananes plantain, manioc, igname, poissons entiers ou viandes découpées) font
          l&apos;objet d&apos;un encadrement particulier :
        </LegalP>
        <LegalTerms
          indent={false}
          items={[
            { label: "Pré-autorisation bancaire", text: "Lors du passage de la commande, une empreinte temporaire est réservée avec un plafond technique de +15% afin de couvrir d'éventuels écarts de calibre favorables à l'acheteur." },
            { label: "Pesée effective en boutique", text: "Le vendeur pèse précisément les articles sur une balance homologuée DGCCRF. Le montant final débité correspond rigoureusement au ticket de pesée réel. Le solde réservé est immédiatement libéré." },
            { label: "Séquestre des fonds", text: "Les paiements sont opérés via Stripe Payments Europe, Ltd. Les montants restent séquestrés jusqu'à la délivrance effective de la commande à l'acheteur." },
          ]}
        />
      </LegalSection>

      <LegalSection id="article-5" title="Article 5 — Modalités de retrait (Click & Collect) & Respect de la Chaîne du Froid">
        <LegalP>Le retrait des cabas s&apos;effectue directement en boutique chez l&apos;épicier sélectionné.</LegalP>
        <LegalSubheading>5.1 Conservation sécurisée</LegalSubheading>
        <LegalP>
          Le commerçant s&apos;engage à entreposer immédiatement les denrées réfrigérées et surgelées dans ses enceintes frigorifiques professionnelles régulées (température entre 0°C et +4°C, ou
          -18°C pour les surgelés), séparément des rayons secs, jusqu&apos;à l&apos;arrivée du client.
        </LegalP>
        <LegalSubheading>5.2 Délais et non-retrait</LegalSubheading>
        <LegalP>
          L&apos;Acheteur s&apos;engage à retirer son panier durant la plage horaire convenue. En cas d&apos;absence à la fermeture de l&apos;établissement le jour même, les denrées fraîches et
          périssables sont détruites ou données pour des motifs impérieux d&apos;hygiène alimentaire. Aucun remboursement ne sera exigible sur les produits périssables non retirés du fait de
          l&apos;acheteur.
        </LegalP>
      </LegalSection>

      <LegalSection id="article-6" title="Article 6 — Droit de rétractation et Denrées Périssables">
        <LegalP>
          Conformément aux dispositions de l&apos;article L. 221-28 du Code de la consommation, le droit légal de rétractation de 14 jours <strong>s&apos;applique pas</strong> aux contrats portant
          sur des biens susceptibles de se détériorer ou de se périmer rapidement (fruits frais, légumes, tubercules sensibles, viandes, volailles et produits traiteurs réfrigérés), ainsi
          qu&apos;aux produits descellés ne pouvant être retournés pour raisons d&apos;hygiène (épices ouvertes, contenants d&apos;huile entamés, cosmétiques sans opercule).
        </LegalP>
        <LegalP>
          Pour les produits secs manufacturés non périssables sous emballage d&apos;origine scellé (farines, sauces en pot hermétique, riz conditionné), l&apos;acheteur bénéficie du délai légal
          de 14 jours francs pour retourner l&apos;article à ses frais au magasin vendeur.
        </LegalP>
      </LegalSection>

      <LegalSection id="article-7" title="Article 7 — Réclamations, Garanties Légales & Click & Check">
        <LegalP>
          L&apos;Acheteur bénéficie de la garantie légale de conformité (articles L. 217-3 et suivants du Code de la consommation) et de la garantie des défauts cachés (articles 1641 et suivants
          du Code civil).
        </LegalP>
        <LegalP>
          En cas de non-conformité flagrante constatée lors de la remise au comptoir, l&apos;Acheteur doit le signaler immédiatement au commerçant. Si l&apos;anomalie est remarquée à domicile, la
          réclamation doit être déposée dans un délai de <strong>12 heures</strong> suivant le retrait via la rubrique « Mon Compte &gt; Réclamation » accompagnée d&apos;une photographie du
          produit et de son étiquette de traçabilité.
        </LegalP>
      </LegalSection>

      <LegalSection id="article-8" title="Article 8 — Responsabilité, Médiation & Droit Applicable">
        <LegalP>
          Les présentes CGU/CGV sont soumises au droit français. En cas de différend non résolu avec notre support sous 30 jours, l&apos;Acheteur consommateur a la faculté de saisir
          gratuitement le Médiateur du Commerce Coopératif et Associé (FCA), 77 rue de Lourmel, 75015 Paris (<LegalLink href="https://www.mcca-mediation.fr">www.mcca-mediation.fr</LegalLink>).
          Voir aussi <LegalLink href={routes.main.mediation}>Médiation de la consommation &amp; droit de rétractation</LegalLink>.
        </LegalP>
        <LegalNote>Plateforme européenne de règlement en ligne des litiges : https://ec.europa.eu/consumers/odr</LegalNote>
      </LegalSection>
    </LegalDocument>
  );
}
