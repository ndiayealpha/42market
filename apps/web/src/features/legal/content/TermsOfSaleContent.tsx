import { LEGAL_DOCUMENTS, LEGAL_ENTITY } from "@/src/config/legal-entity";
import { routes } from "@/src/lib/routing/routes";

import { PrintButton } from "../LegalActions";
import {
  LegalDocument,
  LegalEmail,
  LegalLead,
  LegalLink,
  LegalMeta,
  LegalNote,
  LegalP,
  LegalPill,
  LegalQuote,
  LegalRevision,
  LegalRule,
  LegalSection,
  LegalSubheading,
  LegalTerms,
  LegalText,
  LegalTitle,
  LegalToc,
} from "../LegalDocument";

const SUMMARY = [
  {
    situation: "Réception de la commande",
    rule: "Retrait en boutique uniquement, sur le créneau choisi. Aucune livraison à domicile.",
    basis: "Service Click & Collect",
  },
  {
    situation: "Paiement",
    rule: "Sur place au retrait, ou par carte lorsque l'épicerie l'accepte : la carte est autorisée à la commande, puis débitée au retrait pour le montant réellement remis.",
    basis: "DSP2 (UE 2015/2366)",
  },
  {
    situation: "Annulation",
    rule: "Possible depuis votre commande tant que l'épicerie ne l'a pas acceptée. Ensuite, contactez directement l'épicerie.",
    basis: "Fonctionnement du service",
  },
  {
    situation: "Commande non retirée",
    rule: "Annulée automatiquement 24 h après la fin du créneau de retrait : rien n'est débité et les produits sont remis en rayon.",
    basis: "Fonctionnement du service",
  },
  {
    situation: "Denrées fraîches et périssables",
    rule: "Pas de droit de rétractation de 14 jours. Vérifiez votre commande au moment du retrait.",
    basis: "Art. L.221-28 4° C. conso",
  },
  {
    situation: "Produits non périssables, emballage intact",
    rule: "Rétractation possible sous 14 jours, auprès de l'épicerie qui vous a vendu le produit.",
    basis: "Art. L.221-18 C. conso",
  },
];

const TOC = [
  { id: "article-1", label: "1. Objet et champ d'application" },
  { id: "article-2", label: "2. Rôle d'intermédiaire & DSA" },
  { id: "article-3", label: "3. Compte, commandes & disponibilité" },
  { id: "article-4", label: "4. Prix & paiement" },
  { id: "article-5", label: "5. Retrait en boutique (Click & Collect)" },
  { id: "article-6", label: "6. Annulation, refus & expiration" },
  { id: "article-7", label: "7. Droit de rétractation" },
  { id: "article-8", label: "8. Réclamations & garanties légales" },
  { id: "article-9", label: "9. Données personnelles & cookies" },
  { id: "article-10", label: "10. Responsabilité, médiation & droit applicable" },
];

/** Figma "Conditions Générales d'Utilisation & de Vente (CGU / CGV)" — only what the platform really does (pickup, on-site or card payment, cancellation, expiry…). */
export function TermsOfSaleContent() {
  const { company, emails, mediator, site } = LEGAL_ENTITY;

  return (
    <LegalDocument title="CGU / CGV">
      <LegalMeta>
        <LegalRevision version={LEGAL_DOCUMENTS.version} updatedAt={LEGAL_DOCUMENTS.updatedAt} />
        <span aria-hidden>•</span>
        <LegalPill tone="green">Place de marché — DSA (UE 2022/2065)</LegalPill>
      </LegalMeta>
      <LegalTitle>Conditions Générales d&apos;Utilisation &amp; de Vente (CGU / CGV)</LegalTitle>
      <LegalLead>Plateforme d&apos;intermédiation locale dédiée aux épiceries du monde, primeurs et artisans de quartier, avec retrait de vos commandes en boutique.</LegalLead>
      <div className="mt-5">
        <PrintButton label="Imprimer / enregistrer en PDF" />
      </div>
      <LegalRule />

      <LegalSection title="Préambule & Rôle de la Marketplace">
        <LegalP>
          <strong>{site.name}</strong> édite une plateforme d&apos;intermédiation locale. Cette infrastructure permet la mise en relation entre des consommateurs (« Acheteurs ») et des commerces
          alimentaires de quartier partenaires (« Vendeurs » ou « épiceries »).
        </LegalP>
        <LegalP>
          Sauf mention expresse et écrite, <strong>{site.name} n&apos;est pas le vendeur des produits</strong>. Le contrat de vente portant sur les produits commandés est conclu directement et
          exclusivement entre vous et l&apos;épicerie indépendante sélectionnée lors de votre commande.
        </LegalP>
      </LegalSection>
      <LegalRule />

      <LegalToc items={TOC} />

      <LegalSection title="Synthèse des règles fondamentales">
        <LegalP className="text-muted-foreground">Aperçu rapide des dispositions applicables à vos achats sur le service {site.name} :</LegalP>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-foreground-strong">
                <th scope="col" className="py-3 pr-4 font-semibold">
                  Situation d&apos;achat
                </th>
                <th scope="col" className="py-3 pr-4 font-semibold">
                  Règle appliquée sur {site.name}
                </th>
                <th scope="col" className="py-3 font-semibold">
                  Fondement
                </th>
              </tr>
            </thead>
            <tbody>
              {SUMMARY.map((row) => (
                <tr key={row.situation} className="border-b border-border align-middle">
                  <th scope="row" className="w-[22%] py-3 pr-4 font-semibold text-foreground-strong">
                    {row.situation}
                  </th>
                  <td className="py-3 pr-4 text-foreground">{row.rule}</td>
                  <td className="w-[20%] py-3 text-muted-foreground">{row.basis}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </LegalSection>

      <LegalSection id="article-1" title="Article 1 — Objet et champ d'application">
        <LegalP>Les présentes Conditions Générales d&apos;Utilisation et de Vente régissent les relations établies sur la plateforme {site.name} entre :</LegalP>
        <LegalTerms
          items={[
            {
              text: (
                <>
                  La société <strong><LegalText value={company.name} /></strong>, éditrice de la place de marché (identité complète dans les{" "}
                  <LegalLink href={routes.main.legalNotice}>mentions légales</LegalLink>) ;
                </>
              ),
            },
            { text: <>Tout utilisateur consommateur qui navigue sur le site ou passe une commande (l&apos;<strong>« Acheteur »</strong>) ;</> },
            { text: <>Les commerçants de détail indépendants référencés sur le service (épiceries du monde, primeurs, artisans de bouche — les <strong>« Vendeurs »</strong>).</> },
          ]}
        />
        <LegalP>
          En créant votre compte (ou en continuant avec votre compte Google), vous déclarez avoir pris connaissance des présentes conditions et les accepter. Elles s&apos;appliquent ensuite à
          chacune de vos commandes, dans la version en vigueur au jour de la commande. Les épiceries partenaires sont, de leur côté, liées à {site.name} par les{" "}
          <LegalLink href={routes.main.sellerTerms}>conditions générales vendeurs</LegalLink>.
        </LegalP>
      </LegalSection>

      <LegalSection id="article-2" title="Article 2 — Rôle d'intermédiaire technique & obligations DSA" reference="Art. L.111-7 C. conso & DSA">
        <LegalP>
          En application du Règlement européen sur les services numériques (<em>Digital Services Act - DSA, UE 2022/2065</em>) et de l&apos;article L. 111-7 du Code de la consommation,{" "}
          {site.name} agit en qualité d&apos;opérateur de plateforme en ligne de mise en relation.
        </LegalP>
        <LegalSubheading>2.1 Qualification juridique et relation bipartite</LegalSubheading>
        <LegalP>
          {site.name} met à disposition l&apos;annuaire des épiceries, la recherche, la présentation des catalogues, la réservation d&apos;un créneau de retrait et, pour les épiceries qui
          l&apos;ont activé, le paiement par carte. Le contrat de vente est formé directement et exclusivement entre l&apos;Acheteur et l&apos;épicerie. Les garanties légales de conformité et des
          vices cachés incombent à l&apos;épicerie, vendeur des produits. {site.name} perçoit une commission auprès des épiceries sur les commandes payées par carte ; cette commission n&apos;est
          pas ajoutée au prix que vous payez.
        </LegalP>
        <LegalSubheading>2.2 Signalement d&apos;un contenu illicite</LegalSubheading>
        <LegalQuote>
          <span className="text-sm">
            Pour signaler un contenu ou un produit qui vous paraît illicite ou non conforme : <LegalEmail value={emails.dsa} /> ou le{" "}
            <LegalLink href={`${routes.main.contact}?motif=probleme`}>formulaire de contact</LegalLink> (motif « Signaler un problème »).
          </span>
        </LegalQuote>
        <LegalSubheading>2.3 Avis des clients</LegalSubheading>
        <LegalP>
          Seul le client qui a retiré une commande auprès d&apos;une épicerie peut déposer un avis sur celle-ci (un avis par commande, de 1 à 5 étoiles, modifiable pendant 30 jours). La note d&apos;une
          épicerie est la moyenne de ses avis publiés. L&apos;équipe {site.name} peut masquer un avis contraire à la loi ou aux règles du service. L&apos;épicerie peut répondre une fois à un avis.
        </LegalP>
      </LegalSection>

      <LegalSection id="article-3" title="Article 3 — Compte, commandes & disponibilité">
        <LegalSubheading>3.1 Compte</LegalSubheading>
        <LegalP>
          Pour commander, vous créez un compte personnel (nom, adresse e-mail, téléphone, mot de passe) ou vous continuez avec votre compte Google. Un e-mail de vérification vous est envoyé. Vous
          êtes responsable de la confidentialité de vos identifiants.
        </LegalP>
        <LegalSubheading>3.2 Commande</LegalSubheading>
        <LegalP>
          Un cabas correspond à une seule épicerie. Vous choisissez un créneau de retrait compatible avec les horaires de l&apos;épicerie (ou le retrait express lorsqu&apos;il est proposé), puis
          vous confirmez la commande. Les offres restent valables tant qu&apos;elles sont affichées et dans la limite des stocks : les unités commandées sont réservées au moment de la commande.
        </LegalP>
        <LegalSubheading>3.3 Acceptation par l&apos;épicerie</LegalSubheading>
        <LegalP>
          Votre commande est transmise à l&apos;épicerie, qui l&apos;accepte ou la refuse (produits manquants, rupture de stock, fermeture exceptionnelle). Sans réponse de l&apos;épicerie dans le délai
          prévu par la plateforme, la commande est annulée automatiquement. Vous êtes informé des étapes de votre commande par notification dans votre compte et, selon vos préférences, par e-mail ou par notification du navigateur.
        </LegalP>
        <LegalSubheading>3.4 Produit finalement indisponible</LegalSubheading>
        <LegalP>
          Si un article ne peut pas être remis (par exemple vendu en boutique entre-temps), l&apos;épicerie le déclare indisponible : il est retiré de la commande, vous ne le payez pas et le
          montant est recalculé. Aucun produit de remplacement n&apos;est ajouté automatiquement à votre commande.
        </LegalP>
      </LegalSection>

      <LegalSection id="article-4" title="Article 4 — Prix & paiement" reference="DSP2 (UE 2015/2366)">
        <LegalP>
          Les prix sont fixés par chaque épicerie et affichés en euros, toutes taxes comprises (TTC). Le retrait en boutique est gratuit. Vous disposez de deux moyens de paiement, selon ce que
          propose l&apos;épicerie :
        </LegalP>
        <LegalTerms
          indent={false}
          items={[
            { label: "Paiement sur place", text: "vous réglez l'épicerie au moment du retrait, par les moyens qu'elle accepte en boutique. Aucun paiement n'est demandé en ligne." },
            {
              label: "Paiement par carte",
              text: "le paiement est opéré par Stripe (page de paiement sécurisée). À la commande, votre carte est seulement autorisée (le montant est réservé sans être débité) ; elle n'est débitée qu'au retrait, pour le montant des articles réellement remis, sans jamais dépasser le montant autorisé. Si la commande est refusée, annulée ou expire, l'autorisation est levée et rien n'est débité (le délai d'affichage de la levée dépend de votre banque). Une autorisation de carte ne dure qu'environ sept jours : le paiement par carte n'est donc possible que pour un retrait dans les six prochains jours, et la page de paiement doit être complétée dans les 30 minutes.",
            },
            {
              label: "Destinataire du paiement",
              text: "le paiement par carte est encaissé directement sur le compte Stripe de l'épicerie, qui est le vendeur. Les données de votre carte sont saisies chez Stripe et ne transitent pas par les serveurs de 42 Markets.",
            },
          ]}
        />
        <LegalP>
          Un reçu récapitulatif au format PDF est téléchargeable depuis votre commande une fois celle-ci retirée et réglée.
        </LegalP>
      </LegalSection>

      <LegalSection id="article-5" title="Article 5 — Retrait en boutique (Click & Collect)">
        <LegalP>Le retrait des commandes s&apos;effectue exclusivement en boutique, chez l&apos;épicerie sélectionnée. {site.name} ne propose pas de livraison à domicile.</LegalP>
        <LegalSubheading>5.1 Remise de la commande</LegalSubheading>
        <LegalP>
          Un QR code et un code de retrait à 6 chiffres sont affichés sur votre commande. À votre arrivée, présentez-les à l&apos;épicerie, qui valide la remise en scannant le QR code ou en saisissant
          le code. Le code est personnel : ne le communiquez qu&apos;à l&apos;épicerie, au moment du retrait. Vérifiez le contenu de votre commande au comptoir.
        </LegalP>
        <LegalSubheading>5.2 Préparation et rappel</LegalSubheading>
        <LegalP>
          Vous êtes prévenu lorsque votre commande est prête. Si elle n&apos;a pas été retirée, un rappel vous est envoyé environ 30 minutes avant la fin de votre créneau.
        </LegalP>
        <LegalSubheading>5.3 Commande non retirée</LegalSubheading>
        <LegalP>
          La commande reste ouverte jusqu&apos;à 24 heures après la fin du créneau de retrait. Au-delà, elle est annulée automatiquement et les produits sont remis en rayon. {site.name} ne
          facture aucun frais en cas de non-retrait : une commande payée par carte n&apos;ayant pas été retirée n&apos;est jamais débitée. Nous vous invitons à retirer vos produits frais dans
          le créneau choisi.
        </LegalP>
        <LegalSubheading>5.4 Conservation des produits</LegalSubheading>
        <LegalP>
          Jusqu&apos;à la remise, la conservation des produits relève de l&apos;épicerie, qui répond de l&apos;application de la réglementation d&apos;hygiène. Après le retrait, il vous appartient de
          respecter la chaîne du froid et les conditions de conservation indiquées sur les produits.
        </LegalP>
      </LegalSection>

      <LegalSection id="article-6" title="Article 6 — Annulation, refus & expiration">
        <LegalTerms
          indent={false}
          items={[
            {
              label: "6.1 Annulation par l'Acheteur",
              text: "depuis la page de votre commande, tant que l'épicerie ne l'a pas acceptée. La commande est alors annulée, les articles sont remis en rayon, rien ne vous est facturé et l'éventuelle autorisation de carte est levée. Une fois la commande acceptée, contactez directement l'épicerie.",
            },
            {
              label: "6.2 Refus par l'épicerie",
              text: "l'épicerie peut refuser une commande (produits manquants, rupture de stock, fermeture exceptionnelle). Vous en êtes informé avec le motif et rien n'est débité.",
            },
            {
              label: "6.3 Annulation automatique",
              text: "une commande est annulée automatiquement si l'épicerie ne l'accepte pas dans le délai prévu, si le paiement par carte n'est pas finalisé, ou si elle n'est pas retirée dans les 24 heures qui suivent la fin du créneau.",
            },
          ]}
        />
      </LegalSection>

      <LegalSection id="article-7" title="Article 7 — Droit de rétractation" reference="Art. L.221-18 et L.221-28 C. conso">
        <LegalP>
          Conformément à l&apos;article L. 221-18 du Code de la consommation, vous disposez de 14 jours à compter de la réception des biens (remise en boutique) pour vous rétracter, sans avoir à
          motiver votre décision, sauf exceptions légales. Le droit de rétractation <strong>ne s&apos;applique pas</strong> notamment (article L. 221-28) aux biens susceptibles de se détériorer
          ou de se périmer rapidement (fruits et légumes frais, viandes, poissons, produits laitiers, produits traiteurs réfrigérés…), aux biens confectionnés selon vos spécifications, ni aux biens
          descellés après remise qui ne peuvent être renvoyés pour des raisons d&apos;hygiène ou de protection de la santé (épices ou huiles entamées, produits d&apos;hygiène descellés…).
        </LegalP>
        <LegalP>
          Pour les produits non périssables dans leur emballage d&apos;origine intact, la rétractation s&apos;exerce auprès de l&apos;épicerie qui vous a vendu le produit, par toute déclaration
          dénuée d&apos;ambiguïté (un formulaire type est disponible sur la page <LegalLink href={routes.main.mediation}>Médiation &amp; rétractation</LegalLink>). Les frais de retour du produit
          à l&apos;épicerie sont à votre charge.
        </LegalP>
      </LegalSection>

      <LegalSection id="article-8" title="Article 8 — Réclamations & garanties légales">
        <LegalP>
          Vous bénéficiez de la garantie légale de conformité (articles L. 217-3 et suivants du Code de la consommation) et de la garantie des vices cachés (articles 1641 et suivants du Code
          civil), qui s&apos;exercent à l&apos;égard de l&apos;épicerie. Les présentes conditions ne limitent pas vos droits légaux.
        </LegalP>
        <LegalP>
          En cas de non-conformité constatée lors de la remise, signalez-la immédiatement à l&apos;épicerie. Si vous la constatez après le retrait, contactez l&apos;épicerie, ou écrivez-nous depuis
          le <LegalLink href={`${routes.main.contact}?motif=probleme`}>formulaire de contact</LegalLink> (motif « Signaler un problème »), dans les meilleurs délais et avec, si possible, une
          photographie du produit et de son étiquette.
        </LegalP>
      </LegalSection>

      <LegalSection id="article-9" title="Article 9 — Données personnelles & cookies">
        <LegalP>
          Le traitement de vos données personnelles et l&apos;usage des cookies sont décrits dans la <LegalLink href={routes.main.privacyPolicy}>politique de confidentialité</LegalLink>. Les
          informations sur les allergènes et la traçabilité figurent sur la page <LegalLink href={routes.main.foodInformation}>Informations alimentaires</LegalLink>.
        </LegalP>
      </LegalSection>

      <LegalSection id="article-10" title="Article 10 — Responsabilité, médiation & droit applicable">
        <LegalP>
          {site.name} s&apos;efforce d&apos;assurer la disponibilité du service sans pouvoir garantir un accès ininterrompu. Elle n&apos;est pas responsable de l&apos;exécution de la vente, qui
          relève de l&apos;épicerie. Les présentes CGU/CGV sont soumises au droit français.
        </LegalP>
        <LegalP>
          En cas de litige, adressez d&apos;abord une réclamation écrite à l&apos;épicerie ou à {site.name} (<LegalLink href={routes.main.contact}>formulaire de contact</LegalLink>). Si aucune
          solution n&apos;est trouvée, vous pouvez recourir gratuitement au médiateur de la consommation :{" "}
          <LegalText value={mediator.name} />
          {mediator.website && (
            <>
              {" "}
              (<LegalLink href={mediator.website}>{mediator.website.replace(/^https?:\/\//, "")}</LegalLink>)
            </>
          )}
          . Voir aussi <LegalLink href={routes.main.mediation}>Médiation de la consommation &amp; droit de rétractation</LegalLink>.
        </LegalP>
        <LegalNote>À défaut de résolution amiable, les tribunaux compétents sont déterminés selon les règles de droit commun et du Code de la consommation.</LegalNote>
      </LegalSection>
    </LegalDocument>
  );
}
