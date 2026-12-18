import { PrintButton } from "../LegalActions";
import { LegalDocument, LegalLead, LegalMeta, LegalNote, LegalP, LegalRule, LegalSection, LegalTerms, LegalTitle } from "../LegalDocument";

/** Figma "Conditions Générales Vendeurs & Charte Partenaires". */
export function SellerTermsContent() {
  return (
    <LegalDocument title="Conditions vendeurs">
      <LegalMeta>
        <span className="font-semibold tracking-wide uppercase">Cadre contractuel B2B • Version 1.0 MVP • Applicable au 1er janvier 2026</span>
      </LegalMeta>
      <LegalTitle>Conditions Générales Vendeurs &amp; Charte Partenaires</LegalTitle>
      <LegalLead>Cadre contractuel transparent et équitable régissant les relations entre la plateforme 42 Markets et les commerces de proximité indépendants.</LegalLead>
      <LegalRule />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">Statut : En vigueur • Référent : Saint-Étienne (42000) • Support : 04 77 00 42 42</p>
        <PrintButton label="Imprimer / enregistrer en PDF" variant="solid" />
      </div>
      <LegalRule />

      <LegalSection id="preambule" title="Préambule — Le Pacte de Confiance Réciproque">
        <LegalP>
          Le partenariat entre 42 Markets et chaque épicier indépendant repose sur une relation équilibrée, des engagements réciproques et le respect strict du commerce de proximité. 42 Markets
          garantit un référencement géolocalisé ciblé sur le bassin stéphanois, un paiement intégralement sécurisé sans risque d&apos;impayé client, des outils de préparation simples et une
          assistance humaine locale dédiée. En contrepartie, le commerçant partenaire s&apos;engage sur l&apos;exactitude de ses inventaires, l&apos;application de prix strictement identiques à
          ceux pratiqués en magasin, et le respect rigoureux des standards de fraîcheur et d&apos;hygiène alimentaire.
        </LegalP>
      </LegalSection>
      <LegalRule />

      <LegalSection id="article-1" title="Article 1. Admissibilité & Pièces Justificatives">
        <LegalP>
          La vente sur la place de marché 42 Markets est exclusivement réservée aux personnes morales et entrepreneurs individuels légalement constitués et immatriculés en France. Pour être
          référencé et maintenir son compte actif, l&apos;épicier partenaire doit impérativement fournir et actualiser les documents suivants :
        </LegalP>
        <LegalTerms
          items={[
            {
              label: "1.1 Immatriculation légale",
              text: "Extrait Kbis ou attestation d'inscription au Registre National des Entreprises (INPI) datant de moins de 3 mois, mentionnant explicitement une activité principale de commerce alimentaire de détail, assorti d'un numéro SIRET actif.",
            },
            {
              label: "1.2 Déclaration sanitaire DDPP",
              text: "Récépissé officiel de déclaration auprès de la Direction Départementale de la Protection des Populations (Cerfa n° 13984) pour l'exploitation et la manipulation de denrées alimentaires.",
            },
            {
              label: "1.3 Assurance RC Professionnelle",
              text: "Police d'assurance responsabilité civile professionnelle en cours de validité, garantissant expressément l'activité d'épicerie et les risques liés aux intoxications alimentaires ou vices cachés des denrées.",
            },
            {
              label: "1.4 Identité bancaire & KYC",
              text: "RIB au nom de l'entreprise (IBAN européen SEPA) validé selon la réglementation européenne antiblanchiment (procédure Stripe Connect / ACPR).",
            },
          ]}
        />
      </LegalSection>

      <LegalSection id="article-2" title="Article 2. Engagements de l'Épicier">
        <LegalTerms
          indent={false}
          items={[
            {
              label: "2.1 Exactitude des stocks et disponibilité immédiate",
              text: "Le commerçant s'engage à actualiser quotidiennement son catalogue en ligne. Tout produit étiqueté « Disponible » sur la plateforme engage l'épicier quant à sa disponibilité physique immédiate en magasin au moment de la commande.",
            },
            {
              label: "2.2 Principe de substitution sans surcoût",
              text: "En cas de rupture exceptionnelle imprévue constatée après passation de commande, l'épicier doit proposer via l'interface un produit équivalent ou supérieur en qualité et quantité, sans aucun surcoût facturable au client.",
            },
            {
              label: "2.3 Parité tarifaire stricte",
              text: "Le prix unitaire TTC affiché sur l'application 42 Markets doit être rigoureusement identique au prix étiqueté en rayon en boutique physique. Toute surfacturation ou majoration artificielle destinée à compenser les frais de service est formellement prohibée.",
            },
          ]}
        />
      </LegalSection>

      <LegalSection id="article-3" title="Article 3. Modèle Financier & Commissions">
        <LegalP>Le modèle de rémunération est transparent et sans engagement de durée pour la formule initiale :</LegalP>
        <LegalTerms
          items={[
            {
              label: "3.1 Formule Starter",
              text: "Abonnement mensuel à 0,00 € / mois. Commission unique de 12% TTC sur le montant total des ventes réalisées en ligne. Les frais de transaction bancaire Stripe sont intégralement inclus dans cette commission.",
            },
            {
              label: "3.2 Formule Pro Artisan",
              text: "Destinée aux volumes réguliers (dès 80 commandes mensuelles). Abonnement de 29,00 € HT / mois et taux de commission préférentiel réduit à 8% TTC, incluant l'ensemble des frais de traitement bancaire.",
            },
            {
              label: "3.3 Illustration financière",
              text: "Sur un panier client validé de 50,00 € TTC sous formule Starter (commission de 12%), le commerçant perçoit un versement net exact de 44,00 €, sans frais de virement ni déduction additionnelle.",
            },
          ]}
        />
      </LegalSection>

      <LegalSection id="article-4" title="Article 4. Cycle de Facturation Électronique & Reversements J+7">
        <LegalTerms
          indent={false}
          items={[
            {
              label: "4.1 Reversement hebdomadaire automatisé",
              text: "Les ventes nettes consolidées du lundi 00h00 au dimanche 23h59 sont virées automatiquement chaque lundi suivant (cycle J+7) vers le compte bancaire professionnel renseigné par le commerçant.",
            },
            {
              label: "4.2 Séquestre et cantonnement des fonds",
              text: "Les règlements clients sont déposés sur un compte de cantonnement sous séquestre agréé par l'ACPR (Stripe Connect). 42 Markets ne détient à aucun moment les fonds propres des commerçants.",
            },
            {
              label: "4.3 Facturation électronique Factur-X",
              text: "Chaque début de mois, un récapitulatif mensuel conforme à la norme fiscale Factur-X (réforme 2026-2027) est mis à disposition, prêt à être transmis à l'expert-comptable du commerçant.",
            },
          ]}
        />
      </LegalSection>

      <LegalSection id="article-5" title="Article 5. Gestion des Commandes & Retraits Click & Collect">
        <LegalTerms
          indent={false}
          items={[
            {
              label: "5.1 Réception et préparation",
              text: "L'épicerie reçoit les commandes instantanément par notification sonore et visuelle. L'emballage des denrées doit être achevé au minimum 15 minutes avant le créneau horaire choisi par le consommateur, dans un conditionnement propre identifié au nom du client et porteur du code de retrait.",
            },
            {
              label: "5.2 Remise et validation au comptoir",
              text: "Le commerçant valide la remise en scannant le QR code présenté sur le smartphone du client ou en composant son code d'authentification à 4 chiffres. Cette opération clôture irrévocablement la commande et déclenche le paiement sans contestation possible.",
            },
          ]}
        />
      </LegalSection>

      <LegalSection id="article-6" title="Article 6. Conformité Sanitaire, DLC & Traçabilité Alimentaire">
        <LegalTerms
          indent={false}
          items={[
            {
              label: "6.1 Règle d'or impérative — Tolérance Zéro DLC",
              text: "Conformément au Règlement CE n° 178/2002, il est formellement interdit de préparer ou délivrer un produit dont la Date Limite de Consommation (DLC) est dépassée. Tout manquement avéré engage la responsabilité du vendeur, entraîne le remboursement immédiat de l'acheteur aux frais exclusifs de l'épicier et peut justifier la suspension immédiate du compte.",
            },
            {
              label: "6.2 Denrées importées et étiquetage INCO",
              text: "Toute denrée importée (Afrique subsaharienne, Maghreb, Asie) vendue au détail ou en vrac doit comporter un étiquetage explicite en langue française mentionnant obligatoirement les 14 allergènes majeurs (Règlement UE n° 1169/2011).",
            },
            {
              label: "6.3 Dates courtes et démarque anti-gaspillage",
              text: "Les denrées à Date de Durabilité Minimale (DDM) courte peuvent être commercialisées dans l'onglet « Panier Malin » avec un rabais minimal de 30%, sous réserve d'indiquer explicitement l'échéance de consommation sur la fiche produit.",
            },
          ]}
        />
      </LegalSection>

      <LegalSection id="article-7" title="Article 7. Résiliation, Suspension & Médiation P2B">
        <LegalTerms
          indent={false}
          items={[
            {
              label: "7.1 Préavis contractuel",
              text: "Conformément au Règlement européen Platform-to-Business (P2B n° 2019/1150), chaque partie peut dénoncer le présent contrat sans indemnité moyennant la notification d'un préavis écrit de 30 jours calendaires.",
            },
            {
              label: "7.2 Motifs de suspension conservatoire immédiate",
              text: "42 Markets se réserve le droit d'interrompre l'accès au service sans préavis en cas de non-respect grave des normes sanitaires DDPP, de manquement réitéré aux obligations d'étiquetage des allergènes, de fraude avérée aux transactions ou de liquidation judiciaire.",
            },
            {
              label: "7.3 Médiation préalable et juridiction",
              text: "En cas de différend commercial portant sur les règlements ou la visibilité, un entretien contradictoire préalable est organisé sous 7 jours ouvrés avec la direction de 42 Markets. À défaut d'accord amiable, compétence exclusive est attribuée aux tribunaux compétents du ressort de la Cour d'Appel de Saint-Étienne.",
            },
          ]}
        />
      </LegalSection>

      <LegalRule />
      <LegalNote>
        En validant l&apos;inscription sur la plateforme 42 Markets, le commerçant déclare avoir pris connaissance et accepté sans réserve les présentes Conditions Générales Vendeurs et la
        Charte Partenaires.
      </LegalNote>
    </LegalDocument>
  );
}
