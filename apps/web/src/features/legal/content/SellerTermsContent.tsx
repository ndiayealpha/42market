import { LEGAL_DOCUMENTS, LEGAL_ENTITY } from "@/src/config/legal-entity";
import { routes } from "@/src/lib/routing/routes";

import { PrintButton } from "../LegalActions";
import { LegalDocument, LegalLead, LegalLink, LegalMeta, LegalNote, LegalP, LegalPill, LegalRevision, LegalRule, LegalSection, LegalTerms, LegalText, LegalTitle, LegalToc } from "../LegalDocument";

const TOC = [
  { id: "preambule", label: "Préambule" },
  { id: "article-1", label: "1. Admissibilité & dossier" },
  { id: "article-2", label: "2. Engagements de l'épicerie" },
  { id: "article-3", label: "3. Paiements & commission" },
  { id: "article-4", label: "4. Gestion des commandes & retraits" },
  { id: "article-5", label: "5. Conformité sanitaire & traçabilité" },
  { id: "article-6", label: "6. Résiliation, suspension & litiges" },
];

/** Figma "Conditions Générales Vendeurs & Charte Partenaires" — reduced to what the merchant space, the orders flow and Stripe Connect really do. */
export function SellerTermsContent() {
  const { company, site } = LEGAL_ENTITY;

  return (
    <LegalDocument title="Conditions vendeurs">
      <LegalMeta>
        <LegalPill tone="dark">Cadre contractuel B2B</LegalPill>
        <LegalRevision version={LEGAL_DOCUMENTS.version} updatedAt={LEGAL_DOCUMENTS.updatedAt} />
      </LegalMeta>
      <LegalTitle>Conditions Générales Vendeurs &amp; Charte Partenaires</LegalTitle>
      <LegalLead>Cadre contractuel régissant les relations entre la plateforme {site.name} et les commerces de proximité indépendants qui y vendent.</LegalLead>
      <LegalRule />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">Statut : en vigueur</p>
        <PrintButton label="Imprimer / enregistrer en PDF" variant="solid" />
      </div>
      <LegalRule />
      <LegalToc items={TOC} />

      <LegalSection id="preambule" title="Préambule — Une relation équilibrée">
        <LegalP>
          Le partenariat entre {site.name} et chaque épicier indépendant repose sur des engagements réciproques. {site.name} met à votre disposition un référencement local (annuaire, catalogue et
          recherche par proximité), un espace commerçant pour recevoir et préparer les commandes, le retrait sécurisé par QR code ou code à 6 chiffres et, si vous l&apos;activez, le paiement par
          carte. En contrepartie, l&apos;épicerie s&apos;engage sur l&apos;exactitude de son catalogue, de ses stocks et de ses prix, et sur le respect des règles d&apos;hygiène et d&apos;information
          des consommateurs.
        </LegalP>
        <LegalP>
          {site.name} est une place de marché : le contrat de vente est conclu entre l&apos;épicerie et son client, qui retire sa commande en boutique. Il n&apos;y a pas de livraison.
        </LegalP>
      </LegalSection>
      <LegalRule />

      <LegalSection id="article-1" title="Article 1. Admissibilité & dossier">
        <LegalP>
          La vente sur la place de marché est réservée aux personnes morales et aux entrepreneurs individuels légalement constitués et immatriculés en France. Votre boutique n&apos;est mise en
          ligne qu&apos;après validation de votre dossier par l&apos;équipe {site.name}.
        </LegalP>
        <LegalTerms
          items={[
            {
              label: "1.1 Dossier d'ouverture",
              text: "nom du responsable, nom et adresse de l'épicerie, e-mail et téléphone, numéro SIRET (contrôlé auprès du registre national des entreprises) et extrait Kbis ou justificatif d'immatriculation déposé en ligne. L'équipe peut refuser un dossier, en indiquant le motif.",
            },
            {
              label: "1.2 Autorisations et assurances",
              text: "vous restez responsable de détenir les déclarations et autorisations requises pour votre activité (notamment la déclaration d'activité auprès de la DDPP pour la manipulation de denrées alimentaires) et une assurance de responsabilité civile professionnelle adaptée. Vous les produisez sur demande de l'équipe ou des autorités.",
            },
            {
              label: "1.3 Paiement par carte (facultatif)",
              text: "pour proposer le paiement par carte, le propriétaire de la boutique ouvre le compte Stripe de l'épicerie depuis l'espace commerçant (rubrique Paiements). Les informations d'identité et bancaires (IBAN) sont saisies directement chez Stripe, selon ses conditions. Sans compte Stripe actif, vos clients règlent sur place.",
            },
          ]}
        />
      </LegalSection>

      <LegalSection id="article-2" title="Article 2. Engagements de l'épicerie">
        <LegalTerms
          indent={false}
          items={[
            {
              label: "2.1 Catalogue, stocks et prix",
              text: "vous tenez à jour vos produits, vos prix de vente (TTC) et vos quantités. Les unités commandées sont réservées automatiquement au moment de la commande ; un produit affiché comme disponible doit pouvoir être remis au client sur son créneau.",
            },
            {
              label: "2.2 Indisponibilité d'un produit",
              text: "si un article commandé ne peut finalement pas être remis, vous le déclarez indisponible dans l'espace commerçant : il est retiré de la commande, le client ne le paie pas et le montant est recalculé. Si plus rien n'est disponible, vous pouvez refuser la commande en indiquant un motif ; le client en est informé. L'outil ne prévoit pas de produit de remplacement : n'ajoutez pas d'article sans l'accord du client.",
            },
            {
              label: "2.3 Informations sur les produits",
              text: "vous êtes responsable de l'exactitude des informations que vous publiez (nom, description, conditionnement, origine, mentions « bio », « halal » ou autres allégations) et de celles que vous devez au consommateur (allergènes, dates). 42 Markets ne vérifie pas ces mentions.",
            },
          ]}
        />
      </LegalSection>

      <LegalSection id="article-3" title="Article 3. Paiements & commission">
        <LegalTerms
          indent={false}
          items={[
            {
              label: "3.1 Paiement sur place",
              text: "vous encaissez directement votre client au comptoir, lors du retrait, avec vos moyens habituels. À la date de ces conditions, aucune commission n'est prélevée sur les commandes réglées sur place.",
            },
            {
              label: "3.2 Paiement par carte",
              text: "le paiement est effectué sur le compte Stripe de votre épicerie (paiement direct) : vous êtes le vendeur, votre nom apparaît sur le relevé du client et vous gérez les éventuelles contestations de paiement depuis votre tableau de bord Stripe. La carte du client est autorisée à la commande, puis débitée au retrait pour le montant des articles réellement remis. 42 Markets ne détient pas ces fonds.",
            },
            {
              label: "3.3 Commission",
              text: "sur les commandes payées par carte, 42 Markets prélève une commission sur le montant encaissé. Le taux en vigueur est affiché dans votre espace commerçant (rubrique Paiements) ; chaque commande conserve le taux appliqué le jour où elle a été passée, même si le taux change ensuite. Les frais de paiement de Stripe sont prélevés par Stripe sur vos ventes.",
            },
            {
              label: "3.4 Versements",
              text: "Stripe verse vos encaissements sur le compte bancaire que vous avez renseigné, selon le calendrier de versement de votre compte Stripe.",
            },
            {
              label: "3.5 Conditions commerciales",
              text: "les autres conditions commerciales éventuelles vous sont présentées lors de l'étude de votre dossier.",
            },
          ]}
        />
      </LegalSection>

      <LegalSection id="article-4" title="Article 4. Gestion des commandes & retraits Click & Collect">
        <LegalTerms
          indent={false}
          items={[
            {
              label: "4.1 Réception et acceptation",
              text: "chaque nouvelle commande apparaît dans votre espace commerçant et vous est signalée (notification, e-mail, notification du navigateur si activée). Vous l'acceptez ou la refusez dans le délai fixé par la plateforme, un rappel vous étant envoyé avant l'échéance ; sans réponse, la commande est annulée automatiquement. Tant que vous ne l'avez pas acceptée, le client peut l'annuler.",
            },
            {
              label: "4.2 Préparation",
              text: "vous préparez la commande pour le créneau choisi à l'aide de la liste « À emballer ». La photo du colis est facultative. Vous marquez la commande comme prête : le client est prévenu.",
            },
            {
              label: "4.3 Remise au comptoir",
              text: "vous validez la remise en scannant le QR code présenté par le client ou en saisissant son code à 6 chiffres. Cette validation clôture la commande et, pour une commande payée par carte, déclenche le débit des articles remis. Les codes refusés sont enregistrés dans l'historique de la commande.",
            },
            {
              label: "4.4 Commande non retirée",
              text: "une commande non retirée est annulée automatiquement 24 heures après la fin du créneau et les unités sont remises en stock ; le client n'est pas débité.",
            },
          ]}
        />
      </LegalSection>

      <LegalSection id="article-5" title="Article 5. Conformité sanitaire & traçabilité">
        <LegalTerms
          indent={false}
          items={[
            {
              label: "5.1 Dates de consommation",
              text: "conformément au Règlement (CE) n° 178/2002, il est interdit de remettre une denrée dont la date limite de consommation (DLC) est dépassée. Un manquement grave peut entraîner la suspension de votre boutique.",
            },
            {
              label: "5.2 Étiquetage des denrées",
              text: "toute denrée vendue, y compris importée ou en vrac, doit respecter l'étiquetage et l'information du consommateur en français, dont la mention des 14 allergènes majeurs (Règlement (UE) n° 1169/2011). Voir la page Informations alimentaires.",
            },
            {
              label: "5.3 Dates courtes et anti-gaspillage",
              text: "vous pouvez signaler un produit à date courte depuis l'espace commerçant et lui appliquer une réduction pour le vendre avant échéance, en indiquant clairement l'échéance au client.",
            },
          ]}
        />
      </LegalSection>

      <LegalSection id="article-6" title="Article 6. Résiliation, suspension & litiges">
        <LegalTerms
          indent={false}
          items={[
            {
              label: "6.1 Préavis",
              text: "conformément au Règlement (UE) 2019/1150 (« P2B »), chaque partie peut mettre fin à la relation, moyennant un préavis écrit de 30 jours calendaires. Vous pouvez aussi mettre en pause la prise de nouvelles commandes depuis votre espace commerçant.",
            },
            {
              label: "6.2 Suspension",
              text: "42 Markets peut suspendre la boutique (elle reste hors ligne, le compte du propriétaire est conservé) en cas de manquement grave aux règles sanitaires ou d'information du consommateur, de fraude avérée ou de contenu illicite. Le motif de la suspension vous est communiqué par e-mail.",
            },
            {
              label: "6.3 Réclamations et juridiction",
              text: (
                <>
                  toute réclamation peut être adressée via le <LegalLink href={routes.main.contact}>formulaire de contact</LegalLink>, en vue d&apos;un règlement amiable. À défaut d&apos;accord,
                  les tribunaux compétents sont ceux du ressort du siège social de {site.name} (<LegalText value={company.registeredOffice} />).
                </>
              ),
            },
          ]}
        />
      </LegalSection>

      <LegalRule />
      <LegalNote>
        Ces conditions s&apos;appliquent à toute épicerie dont la boutique est ouverte sur {site.name}. L&apos;ouverture d&apos;une boutique vaut engagement de les respecter.
      </LegalNote>
    </LegalDocument>
  );
}
