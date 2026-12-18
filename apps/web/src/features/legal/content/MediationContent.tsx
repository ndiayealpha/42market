import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { routes } from "@/src/lib/routing/routes";

import { CopyTextButton } from "../LegalActions";
import { LegalDocument, LegalLead, LegalLink, LegalMeta, LegalNote, LegalP, LegalQuote, LegalRule, LegalSubheading, LegalTerms, LegalTitle } from "../LegalDocument";

const WITHDRAWAL_FORM = `À l'attention de : 42 Markets SAS / Service Rétractations Client
Adresse postale : 1 Place Jean Jaurès, 42000 Saint-Étienne
Courriel : support@42markets.com

Je vous notifie par la présente ma rétractation du contrat portant sur la vente du bien / des biens ci-dessous :

- Numéro de commande : [Indiquer votre n° de commande, ex: #42M-8921]
- Boutique partenaire concernée : [Nom de la boutique ou commerçant]
- Désignation du/des produit(s) sec(s) éligible(s) : [Description précise des produits sous emballage intact]
- Date de commande : [JJ/MM/AAAA]
- Date de réception du colis : [JJ/MM/AAAA]

Nom et prénom du consommateur : [Votre nom complet]
Adresse postale du consommateur : [Votre adresse complète]

Date de la notification : [Date du jour]
Signature du consommateur (uniquement en cas de notification du présent formulaire sur papier) :
________________________________________`;

/** A numbered article: dark circle + heading, body indented under the heading on desktop. */
function Step({ n, id, title, action, children }: { n: number; id: string; title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="mt-10 flex scroll-mt-24 flex-col gap-3 first:mt-0 [hr+&]:mt-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-3 font-heading text-xl font-bold text-foreground-strong sm:text-2xl">
          <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-foreground-strong text-sm font-bold text-white">
            {n}
          </span>
          {title}
        </h2>
        {action}
      </div>
      <div className="flex flex-col gap-3 sm:pl-11">{children}</div>
    </section>
  );
}

function Items({ children }: { children: ReactNode[] }) {
  return (
    <ul className="flex list-disc flex-col gap-2 pl-6 text-[15px] leading-relaxed text-foreground">
      {children.map((child, index) => (
        <li key={index}>{child}</li>
      ))}
    </ul>
  );
}

/** Figma "Médiation de la Consommation & Droit de Rétractation". */
export function MediationContent() {
  return (
    <LegalDocument title="Médiation & rétractation">
      <LegalMeta>
        <Icon name="shield" size={14} decorative />
        <span className="font-semibold tracking-wide uppercase">Conformité Articles L.612-1, R.616-1 &amp; L.221-18 et suiv.</span>
      </LegalMeta>
      <LegalTitle>Médiation de la Consommation &amp; Droit de Rétractation</LegalTitle>
      <LegalLead>
        Un cadre contractuel clair, protecteur et conforme au Code de la consommation pour les acheteurs de la place de marché 42 Markets (Saint-Étienne &amp; Loire).
      </LegalLead>
      <LegalRule />
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <Icon name="store" size={16} decorative />
          42 Markets SAS — RCS Saint-Étienne
        </span>
        <span className="inline-flex items-center gap-2">
          <Icon name="clock" size={16} decorative />
          Mise à jour réglementaire : Mai 2025
        </span>
      </div>
      <LegalRule />

      <div className="flex flex-col">
        <Step n={1} id="reclamations" title="Règlement amiable des litiges & Réclamations">
          <LegalP>
            En cas de différend ou de non-conformité constatée lors de votre achat auprès d&apos;un commerçant partenaire ou sur les services de la plateforme, une démarche amiable préalable
            est obligatoire.
          </LegalP>
          <LegalP>
            Conformément aux dispositions de l&apos;article L.612-2 du Code de la consommation, une réclamation ne peut être examinée par le médiateur de la consommation que si le consommateur
            justifie avoir tenté, au préalable, de résoudre son litige directement auprès de nos services par une réclamation écrite.
          </LegalP>
          <LegalQuote>
            <p className="font-semibold text-foreground-strong">Service Réclamations &amp; Litiges 42 Markets</p>
            <p>
              Courriel : <LegalLink href="mailto:support@42markets.com">support@42markets.com</LegalLink>
            </p>
            <p className="text-sm text-muted-foreground">
              Délai moyen de prise en charge et de médiation interne : <strong className="text-foreground-strong">moins de 48 heures ouvrées</strong>.
            </p>
          </LegalQuote>
        </Step>

        <Step n={2} id="mediateur" title="Médiateur de la consommation référencé">
          <LegalP>
            Si dans un délai d&apos;un (1) mois à compter de l&apos;envoi de votre réclamation écrite, aucune solution amiable n&apos;a pu être trouvée ou si la réponse apportée ne vous donne
            pas satisfaction, vous disposez du droit légal et gratuit de saisir le médiateur de la consommation compétent.
          </LegalP>
          <LegalP>
            42 Markets est engagé dans le processus d&apos;homologation auprès de la CECMC (Commission d&apos;Évaluation et de Contrôle de la Médiation de la Consommation) :
          </LegalP>
          <LegalTerms
            items={[
              { label: "Organisme tiers agréé", text: "CNPM - MÉDIATION CONSOMMATION / FEVAD." },
              { label: "Adresse postale pour saisine par courrier", text: "27, avenue de la Libération, 42000 Saint-Étienne." },
              {
                label: "Télé-saisine dématérialisée",
                text: (
                  <>
                    <LegalLink href="https://portail-mediation.fr">portail-mediation.fr</LegalLink> (dépôt de dossier gratuit et sans frais pour l&apos;acheteur).
                  </>
                ),
              },
            ]}
          />
          <LegalP>
            Conformément à l&apos;article R.612-1 du Code de la consommation, les honoraires et frais de médiation sont intégralement pris en charge par 42 Markets et ses vendeurs
            professionnels.
          </LegalP>
          <LegalP>
            Par ailleurs, pour les litiges transfrontaliers ou tout achat en ligne, la Commission Européenne met à disposition sa plateforme officielle de Règlement en Ligne des Litiges (RLL /
            ODR) accessible à l&apos;adresse suivante : https://ec.europa.eu/consumers/odr.
          </LegalP>
        </Step>

        <Step n={3} id="retractation" title="Droit de rétractation : Modalités & Exclusions">
          <LegalP>
            Conformément aux articles L.221-18 et suivants du Code de la consommation et à la Directive européenne 2011/83/UE, les conditions applicables au droit de rétractation
            s&apos;établissent comme suit :
          </LegalP>
          <LegalSubheading>A. Biens éligibles au droit de rétractation (14 jours calendaires)</LegalSubheading>
          <LegalP>
            Le consommateur dispose d&apos;un délai légal de quatorze (14) jours calendaires à compter de la réception de sa commande pour exercer son droit de rétractation sans avoir à motiver
            sa décision, applicable exclusivement sur les articles non périssables :
          </LegalP>
          <Items>
            {[
              "Produits d'épicerie sèche en emballage d'origine scellé et non descellé (farines, féculents, conserves, thés, condiments, huiles scellées).",
              "Ustensiles de cuisine, poteries, vaisselle artisanale et accessoires ménagers intacts.",
              "Coffrets cadeaux composés exclusivement de denrées non périssables sous scellé.",
            ]}
          </Items>
          <LegalNote>
            Conformément à l&apos;article L.221-23, les frais directs de renvoi des biens demeurent à la charge de l&apos;acheteur, sauf erreur avérée ou accord contraire du commerçant.
          </LegalNote>
          <LegalSubheading>B. Exclusions formelles selon l&apos;Article L.221-28 du Code de la consommation</LegalSubheading>
          <LegalP>Le droit de rétractation ne peut être exercé pour les contrats portant sur :</LegalP>
          <Items>
            {[
              <>
                <strong>Les denrées alimentaires fraîches et rapidement périssables (Art. L.221-28 4°) :</strong> viandes fraîches, volailles découpées, poissons, produits laitiers, fruits,
                légumes et tubercules ultra-frais.
              </>,
              <>
                <strong>Les biens descellés par l&apos;acheteur après la livraison</strong> et qui ne peuvent être renvoyés pour des raisons d&apos;hygiène ou de protection de la santé (Art.
                L.221-28 5°).
              </>,
              <>
                <strong>Les denrées préparées sur mesure ou nettement personnalisées</strong> à la demande du client (Art. L.221-28 3°).
              </>,
            ]}
          </Items>
          <LegalP>
            <em>Rappel légal :</em> Ces exclusions n&apos;affectent en rien le bénéfice de la <strong>garantie légale de conformité</strong> (articles L.217-3 et suivants) applicable en cas
            de produit détérioré, abîmé ou non conforme.
          </LegalP>
        </Step>

        <Step n={4} id="formulaire" title="Formulaire type de rétractation" action={<CopyTextButton text={WITHDRAWAL_FORM} label="Copier le texte du formulaire" />}>
          <LegalP>
            Modèle officiel conforme à l&apos;annexe de l&apos;article R.221-1 du Code de la consommation. À adresser sous 14 jours calendaires à <strong>support@42markets.com</strong> ou par
            courrier recommandé avec AR.
          </LegalP>
          <pre className="overflow-x-auto rounded-xl border border-border bg-[#f5f3f1] p-5 font-mono text-[13px] leading-relaxed whitespace-pre-wrap text-foreground">{WITHDRAWAL_FORM}</pre>
          <LegalNote>Modèle réglementaire — Reproduction libre pour exercice de vos droits contractuels.</LegalNote>
        </Step>

        <Step n={5} id="faq" title="Foire aux questions : Incidents fréquents">
          <LegalSubheading>Que faire si un légume ou un tubercule arrive abîmé ou altéré ?</LegalSubheading>
          <LegalP>
            Bien que les denrées fraîches soient exclues du droit de rétractation discrétionnaire, vous bénéficiez de la <strong>garantie légale de conformité</strong> (art. L.217-4 du Code de
            la consommation).
          </LegalP>
          <Items>
            {[
              <>
                Prenez une photo nette du produit altéré ou coupé dans les <strong>2 heures suivant la livraison</strong> ou le retrait.
              </>,
              <>
                Déposez votre réclamation directement sur votre compte client (onglet <em>Mon Cabas &gt; Signaler un incident</em>) ou par courriel à <strong>support@42markets.com</strong>.
              </>,
              "Après vérification, le remboursement direct ou l'émission d'un avoir immédiat est opéré selon votre choix.",
            ]}
          </Items>
          <LegalSubheading>Que se passe-t-il si une commande Click &amp; Collect n&apos;est pas retirée à temps ?</LegalSubheading>
          <Items>
            {[
              "Les denrées fraîches et surgelées sont maintenues en chaîne du froid jusqu'au terme de la plage convenue. Passé un délai de sécurité sanitaire de 4 heures après l'échéance du créneau, les denrées fraîches sont détruites pour motif légal d'hygiène alimentaire, sans droit à remboursement.",
              "Pour les produits secs et d'épicerie, ils restent conservés chez le commerçant pendant 5 jours ouvrés, avec possibilité d'aménager un report de retrait depuis votre espace client.",
            ]}
          </Items>
        </Step>
      </div>

      <LegalRule />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-3">
          <Icon name="shield" size={22} decorative />
          <div>
            <p className="font-semibold text-foreground-strong">Engagement Qualité &amp; Sécurité 42 Markets</p>
            <p className="text-xs text-muted-foreground">Séquestre bancaire garanti jusqu&apos;à confirmation de livraison conforme.</p>
          </div>
        </div>
        <Link href={routes.main.contact} className="inline-flex items-center gap-1 text-sm font-semibold text-foreground-strong hover:underline">
          Contact direct Direction Juridique
          <Icon name="arrow-right" size={16} decorative />
        </Link>
      </div>
    </LegalDocument>
  );
}
