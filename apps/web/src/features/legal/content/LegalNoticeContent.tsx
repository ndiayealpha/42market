import Link from "next/link";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { LEGAL_DOCUMENTS, LEGAL_ENTITY } from "@/src/config/legal-entity";
import { routes } from "@/src/lib/routing/routes";

import { PrintButton } from "../LegalActions";
import {
  LegalColumns,
  LegalDocument,
  LegalEmail,
  LegalFields,
  LegalLead,
  LegalLink,
  LegalMeta,
  LegalNote,
  LegalP,
  LegalPill,
  LegalRevision,
  LegalRule,
  LegalSection,
  LegalSubheading,
  LegalTerms,
  LegalText,
  LegalTitle,
} from "../LegalDocument";

/** Figma "Mentions Légales — 42 Markets". Identity data comes from src/config/legal-entity.ts (« À compléter » while unknown). */
export function LegalNoticeContent() {
  const { company, emails, host, site } = LEGAL_ENTITY;
  const dpoContact = `${routes.main.contact}?motif=autre`;

  return (
    <LegalDocument title="Mentions légales">
      <LegalMeta>
        <LegalPill tone="dark">
          <Icon name="shield" size={14} decorative />
          Obligatoire LCEN art. 6
        </LegalPill>
        <LegalRevision version={LEGAL_DOCUMENTS.version} updatedAt={LEGAL_DOCUMENTS.updatedAt} />
        <LegalPill tone="green">Régime France / UE</LegalPill>
      </LegalMeta>
      <LegalTitle>Mentions légales</LegalTitle>
      <LegalLead>
        Dispositions légales d&apos;identification de l&apos;opérateur de la place de marché <strong className="text-foreground-strong">{site.name}</strong>, régie par la loi n° 2004-575 du 21 juin 2004
        pour la confiance dans l&apos;économie numérique (LCEN) et le Règlement (UE) 2022/2065 relatif aux services numériques (Digital Services Act - DSA).
      </LegalLead>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-foreground-strong">
        <PrintButton label="Imprimer le document" />
        <span aria-hidden className="text-muted-foreground print:hidden">
          •
        </span>
        <span className="inline-flex items-center gap-2">
          <Icon name="mail" size={16} decorative />
          <LegalEmail value={emails.legal} />
        </span>
        <span aria-hidden className="text-muted-foreground print:hidden">
          •
        </span>
        <Link href={dpoContact} className="inline-flex items-center gap-2 hover:underline print:hidden">
          <Icon name="shield" size={16} decorative />
          Contacter pour mes données personnelles
        </Link>
      </div>
      <LegalRule />

      <LegalSection id="editeur" title="1. Éditeur de la plateforme" reference="Art. 6-III-1 LCEN">
        <LegalP>
          Le site internet accessible à l&apos;adresse <LegalLink href={site.url}>{site.url}</LegalLink> est conçu, édité et exploité par la société :
        </LegalP>
        <LegalFields
          items={[
            { label: "Dénomination sociale", value: <LegalText value={company.name} /> },
            { label: "Forme juridique", value: <LegalText value={company.legalForm} /> },
            { label: "Capital social", value: <LegalText value={company.shareCapital} /> },
            { label: "Siège social", value: <LegalText value={company.registeredOffice} /> },
            { label: "Numéro d'immatriculation", value: <LegalText value={company.registration} /> },
            { label: "Numéro SIREN", value: <LegalText value={company.siren} /> },
            { label: "Numéro SIRET", value: <LegalText value={company.siret} /> },
            { label: "Code APE / NAF", value: <LegalText value={company.apeCode} /> },
            { label: "Numéro de TVA intracommunautaire", value: <LegalText value={company.vatNumber} /> },
            { label: "Téléphone", value: <LegalText value={company.phone} /> },
          ]}
        />
        <LegalP>
          <strong className="text-foreground-strong">Contact : </strong>
          par courrier électronique à l&apos;adresse <LegalEmail value={emails.legal} /> ou depuis le <LegalLink href={routes.main.contact}>formulaire de contact</LegalLink> du site.
        </LegalP>
      </LegalSection>

      <LegalSection id="directeur-publication" title="2. Directeur de la publication" reference="Art. 93-2 Loi du 29/07/1982">
        <LegalP>
          Au sens de l&apos;article 93-2 de la loi n° 82-652 du 29 juillet 1982 sur la communication audiovisuelle, le directeur de la publication de la plateforme {site.name} est :{" "}
          <LegalText value={LEGAL_ENTITY.publicationDirector} />
        </LegalP>
      </LegalSection>

      <LegalSection id="hebergement" title="3. Hébergement du site" reference="Art. 6-III-2 LCEN">
        <LegalP>
          Le site et ses données (comptes, commandes, fichiers téléversés) sont hébergés en France, sur un serveur privé virtuel (VPS) loué auprès de l&apos;hébergeur ci-dessous.
        </LegalP>
        <LegalColumns>
          <div className="flex flex-col gap-1.5">
            <LegalSubheading>Hébergeur</LegalSubheading>
            <p className="text-[15px] text-foreground-strong">{host.name}</p>
            <LegalFields
              items={[
                { label: "Société", value: <LegalText value={host.companyName} /> },
                { label: "Adresse", value: <LegalText value={host.address} /> },
                { label: "Immatriculation", value: <LegalText value={host.registration} /> },
                { label: "Téléphone", value: <LegalText value={host.phone} /> },
              ]}
            />
            <p className="text-sm">
              <LegalLink href={host.website}>{host.website.replace("https://", "")}</LegalLink>
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <LegalSubheading>Services tiers utilisés par le site</LegalSubheading>
            <LegalP className="text-sm text-muted-foreground">
              Le paiement par carte (Stripe), la connexion avec Google, les cartes intégrées (Google Maps) et l&apos;envoi des e-mails font intervenir des prestataires distincts de l&apos;hébergeur.
              Ils sont détaillés dans la <LegalLink href={routes.main.privacyPolicy}>politique de confidentialité</LegalLink>.
            </LegalP>
          </div>
        </LegalColumns>
      </LegalSection>

      <LegalSection id="activite" title="4. Nature de l'activité et statut de marketplace" reference="Art. L. 111-7 Code conso & DSA">
        <LegalP>
          En application de l&apos;article L. 111-7 du Code de la consommation et du Règlement (UE) 2022/2065 (Digital Services Act - DSA), il est expressément rappelé que la plateforme{" "}
          <strong className="text-foreground-strong">{site.name}</strong> opère exclusivement en qualité d&apos;
          <strong className="text-foreground-strong">opérateur de plateforme en ligne de mise en relation (place de marché)</strong>.
        </LegalP>
        <LegalP>
          {site.name} met à disposition des outils numériques (annuaire et catalogues des épiceries, réservation en Click &amp; Collect avec{" "}
          <strong className="text-foreground-strong">retrait en boutique uniquement</strong>, module de paiement par carte pour les épiceries qui l&apos;activent) permettant de mettre en relation
          des <strong className="text-foreground-strong">commerçants indépendants</strong> (épiceries de proximité, épiceries du monde, primeurs, artisans de bouche) avec des{" "}
          <strong className="text-foreground-strong">consommateurs</strong>. Aucune livraison à domicile n&apos;est proposée.
        </LegalP>
        <LegalSubheading>Formation et exécution des contrats de vente alimentaire</LegalSubheading>
        <LegalTerms
          indent={false}
          items={[
            {
              label: "Contrat de vente directe",
              text: "Le contrat de vente portant sur les denrées et produits est conclu directement et exclusivement entre le client acheteur et l'épicerie partenaire sélectionnée. Le client paie l'épicerie : sur place au retrait, ou par carte sur le compte Stripe de l'épicerie.",
            },
            {
              label: "Responsabilité des produits et de leur information",
              text: "L'épicerie partenaire est seule responsable de la conformité des produits qu'elle remet, du respect des dates limites, de l'exactitude des informations qu'elle publie (origine, composition, allergènes) et des prix affichés.",
            },
            {
              label: "Rôle de 42 Markets",
              text: "42 Markets fournit l'infrastructure technique (catalogue, commande, suivi, notifications, module de paiement). Elle n'est pas partie à la vente, ne détient pas les produits et n'encaisse pas le prix des produits pour son compte. Sur les paiements par carte, elle perçoit une commission auprès de l'épicerie, selon les conditions applicables aux vendeurs.",
            },
          ]}
        />
      </LegalSection>

      <LegalSection id="propriete-intellectuelle" title="5. Propriété intellectuelle & marques" reference="Code de la Propriété Intellectuelle">
        <LegalP>
          L&apos;ensemble des éléments constituant la plateforme {site.name} (notamment marque, logotypes, charte graphique, architecture et ergonomie du site, code source, textes et
          illustrations) sont la propriété exclusive de la société <strong className="text-foreground-strong"><LegalText value={company.name} /></strong> ou font l&apos;objet de licences concédées par
          des tiers.
        </LegalP>
        <LegalP>
          Toute reproduction, représentation, modification, extraction ou exploitation totale ou partielle du contenu du site sans l&apos;autorisation écrite préalable est prohibée au titre
          des articles L. 335-2 et suivants du Code de la propriété intellectuelle.
        </LegalP>
        <LegalNote>
          Note : les noms, marques, logos et photographies des épiceries et des producteurs affichés sur la plateforme restent la propriété de leurs détenteurs respectifs.
        </LegalNote>
      </LegalSection>

      <LegalSection id="donnees-personnelles" title="6. Données personnelles & contact" reference="Règlement RGPD 2016/679">
        <LegalP>
          Conformément au Règlement Général sur la Protection des Données (RGPD 2016/679) et à la loi n° 78-17 « Informatique et Libertés » du 6 janvier 1978 modifiée, tout utilisateur
          bénéficie de droits d&apos;accès, de rectification, de limitation, d&apos;opposition, de portabilité et d&apos;effacement de ses données personnelles. Le détail des traitements figure
          dans la <LegalLink href={routes.main.privacyPolicy}>politique de confidentialité</LegalLink>.
        </LegalP>
        <LegalColumns>
          <div className="flex flex-col gap-1.5">
            <LegalSubheading>Contact pour vos données personnelles</LegalSubheading>
            <LegalP className="text-sm text-muted-foreground">Pour toute demande d&apos;exercice de vos droits ou renseignement sur les traitements de données :</LegalP>
            <LegalFields
              items={[
                { label: "Interlocuteur", value: <LegalText value={LEGAL_ENTITY.dpo.name} /> },
                { label: "Courriel", value: <LegalEmail value={emails.dpo} /> },
              ]}
            />
            <p className="text-sm text-muted-foreground">
              En attendant, <LegalLink href={dpoContact}>écrivez-nous via le formulaire de contact</LegalLink>. Le téléchargement de vos données et la suppression de votre compte se font depuis la
              page <LegalLink href={routes.main.security}>Sécurité</LegalLink> de votre compte.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <LegalSubheading>Réclamation auprès de l&apos;autorité</LegalSubheading>
            <LegalP className="text-sm text-muted-foreground">
              En cas de contestation non résolue, vous pouvez saisir l&apos;autorité de contrôle nationale : CNIL (Commission Nationale de l&apos;Informatique et des Libertés).
            </LegalP>
            <p className="text-[15px] text-foreground">
              <LegalLink href="https://www.cnil.fr">www.cnil.fr</LegalLink> (plainte en ligne)
            </p>
            <p className="text-sm text-muted-foreground">3 Place de Fontenoy, TSA 80715, 75334 Paris Cedex 07</p>
          </div>
        </LegalColumns>
      </LegalSection>

      <LegalSection id="credits" title="7. Crédits">
        <LegalP>
          La première position affichée à un visiteur est estimée à partir de son adresse IP grâce à la base « IP to City Lite » de{" "}
          <LegalLink href="https://db-ip.com">IP Geolocation by DB-IP</LegalLink>, diffusée sous licence CC BY 4.0.
        </LegalP>
      </LegalSection>
    </LegalDocument>
  );
}
