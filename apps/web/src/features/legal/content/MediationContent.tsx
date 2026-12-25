import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { LEGAL_DOCUMENTS, LEGAL_ENTITY } from "@/src/config/legal-entity";
import { routes } from "@/src/lib/routing/routes";

import { CopyTextButton } from "../LegalActions";
import {
  LegalDocument,
  LegalEmail,
  LegalLead,
  LegalLink,
  LegalMeta,
  LegalNote,
  LegalP,
  LegalQuote,
  LegalRule,
  LegalSubheading,
  LegalTerms,
  LegalText,
  LegalTitle,
} from "../LegalDocument";

const WITHDRAWAL_FORM = `À l'attention de : [Nom de l'épicerie vendeuse]
Adresse postale : [Adresse de l'épicerie, indiquée sur sa page 42 Markets]
Courriel : [Adresse e-mail de l'épicerie, si elle en a communiqué une]

Je vous notifie par la présente ma rétractation du contrat portant sur la vente du bien / des biens ci-dessous :

- Numéro de commande : [Indiquer votre n° de commande, ex : CMD-AB12CD]
- Désignation du/des produit(s) non périssable(s) concerné(s) : [Description précise des produits sous emballage intact]
- Date de commande : [JJ/MM/AAAA]
- Date de réception (retrait en boutique) : [JJ/MM/AAAA]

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

/** Figma "Médiation de la Consommation & Droit de Rétractation" — mediator and company identity come from src/config/legal-entity.ts. */
export function MediationContent() {
  const { company, emails, mediator, site } = LEGAL_ENTITY;

  return (
    <LegalDocument title="Médiation & rétractation">
      <LegalMeta>
        <Icon name="shield" size={14} decorative />
        <span className="font-semibold tracking-wide uppercase">Conformité Articles L.612-1, R.616-1 &amp; L.221-18 et suiv.</span>
      </LegalMeta>
      <LegalTitle>Médiation de la Consommation &amp; Droit de Rétractation</LegalTitle>
      <LegalLead>Un cadre clair, conforme au Code de la consommation, pour les acheteurs de la place de marché {site.name}.</LegalLead>
      <LegalRule />
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <Icon name="store" size={16} decorative />
          <LegalText value={company.name} />
        </span>
        <span className="inline-flex items-center gap-2">
          <Icon name="clock" size={16} decorative />
          Dernière mise à jour : {LEGAL_DOCUMENTS.updatedAt}
        </span>
      </div>
      <LegalRule />

      <div className="flex flex-col">
        <Step n={1} id="reclamations" title="Règlement amiable des litiges & réclamations">
          <LegalP>
            En cas de différend ou de non-conformité constatée lors de votre achat auprès d&apos;une épicerie partenaire ou sur les services de la plateforme, une démarche amiable préalable est
            nécessaire : adressez d&apos;abord votre réclamation à l&apos;épicerie (ses coordonnées figurent sur sa page) ou à {site.name}.
          </LegalP>
          <LegalP>
            Conformément à l&apos;article L.612-2 du Code de la consommation, une réclamation ne peut être examinée par le médiateur de la consommation que si le consommateur justifie avoir tenté,
            au préalable, de résoudre son litige directement auprès du professionnel par une réclamation écrite.
          </LegalP>
          <LegalQuote>
            <p className="font-semibold text-foreground-strong">Réclamations {site.name}</p>
            <p>
              Formulaire : <LegalLink href={`${routes.main.contact}?motif=probleme`}>formulaire de contact</LegalLink> (motif « Signaler un problème »)
            </p>
            <p>
              Courriel : <LegalEmail value={emails.contact} />
            </p>
          </LegalQuote>
        </Step>

        <Step n={2} id="mediateur" title="Médiateur de la consommation">
          <LegalP>
            Si aucune solution amiable n&apos;a pu être trouvée dans un délai raisonnable après votre réclamation écrite, ou si la réponse apportée ne vous satisfait pas, vous avez le droit de
            recourir gratuitement à un médiateur de la consommation (article L.612-1 du Code de la consommation).
          </LegalP>
          <LegalTerms
            items={[
              { label: "Médiateur de la consommation", text: <LegalText value={mediator.name} /> },
              { label: "Adresse postale pour saisine par courrier", text: <LegalText value={mediator.address} /> },
              {
                label: "Saisine en ligne",
                text: mediator.website ? <LegalLink href={mediator.website}>{mediator.website.replace(/^https?:\/\//, "")}</LegalLink> : <LegalText value={null} />,
              },
            ]}
          />
          <LegalP>La médiation est gratuite pour le consommateur. Le médiateur propose une solution dans les conditions fixées par le Code de la consommation ; vous restez libre de l&apos;accepter ou non.</LegalP>
        </Step>

        <Step n={3} id="retractation" title="Droit de rétractation : modalités & exclusions">
          <LegalP>
            Conformément aux articles L.221-18 et suivants du Code de la consommation et à la Directive européenne 2011/83/UE, les conditions applicables au droit de rétractation s&apos;établissent
            comme suit. Le contrat de vente étant conclu avec l&apos;épicerie, c&apos;est auprès d&apos;elle que vous exercez ce droit.
          </LegalP>
          <LegalSubheading>A. Biens éligibles au droit de rétractation (14 jours calendaires)</LegalSubheading>
          <LegalP>
            Vous disposez d&apos;un délai de quatorze (14) jours calendaires à compter de la réception de votre commande (remise en boutique) pour exercer votre droit de rétractation sans avoir à
            motiver votre décision, pour les articles non périssables :
          </LegalP>
          <Items>
            {[
              "Produits d'épicerie sèche en emballage d'origine scellé et non descellé (farines, féculents, conserves, thés, condiments, huiles scellées).",
              "Ustensiles de cuisine, vaisselle et accessoires ménagers intacts.",
            ]}
          </Items>
          <LegalNote>
            Conformément à l&apos;article L.221-23, les frais directs de renvoi des biens à l&apos;épicerie demeurent à votre charge, sauf accord contraire de celle-ci.
          </LegalNote>
          <LegalSubheading>B. Exclusions selon l&apos;article L.221-28 du Code de la consommation</LegalSubheading>
          <LegalP>Le droit de rétractation ne peut être exercé pour les contrats portant sur :</LegalP>
          <Items>
            {[
              <>
                <strong>Les biens susceptibles de se détériorer ou de se périmer rapidement (Art. L.221-28 4°) :</strong> viandes fraîches, volailles, poissons, produits laitiers, fruits, légumes
                et tubercules frais.
              </>,
              <>
                <strong>Les biens descellés après leur remise</strong> qui ne peuvent être renvoyés pour des raisons d&apos;hygiène ou de protection de la santé (Art. L.221-28 5°).
              </>,
              <>
                <strong>Les biens confectionnés selon vos spécifications ou nettement personnalisés</strong> (Art. L.221-28 3°).
              </>,
            ]}
          </Items>
          <LegalP>
            <em>Rappel légal :</em> ces exclusions n&apos;affectent pas la <strong>garantie légale de conformité</strong> (articles L.217-3 et suivants), applicable en cas de produit détérioré,
            abîmé ou non conforme.
          </LegalP>
        </Step>

        <Step n={4} id="formulaire" title="Formulaire type de rétractation" action={<CopyTextButton text={WITHDRAWAL_FORM} label="Copier le texte du formulaire" />}>
          <LegalP>
            Modèle conforme à l&apos;annexe de l&apos;article R.221-1 du Code de la consommation. À adresser sous 14 jours calendaires à l&apos;épicerie vendeuse (par e-mail, si elle en a
            communiqué une, ou par courrier recommandé avec accusé de réception). L&apos;utilisation de ce formulaire est facultative.
          </LegalP>
          <pre className="overflow-x-auto rounded-xl border border-border bg-[#f5f3f1] p-5 font-mono text-[13px] leading-relaxed whitespace-pre-wrap text-foreground">{WITHDRAWAL_FORM}</pre>
          <LegalNote>Modèle réglementaire — reproduction libre pour l&apos;exercice de vos droits.</LegalNote>
        </Step>

        <Step n={5} id="faq" title="Foire aux questions : incidents fréquents">
          <LegalSubheading>Que faire si un légume ou un tubercule est abîmé ou altéré ?</LegalSubheading>
          <LegalP>
            Bien que les denrées fraîches soient exclues du droit de rétractation, vous bénéficiez de la <strong>garantie légale de conformité</strong> (art. L.217-4 du Code de la consommation).
          </LegalP>
          <Items>
            {[
              "Signalez-le immédiatement à l'épicerie si vous le constatez au comptoir, avant de repartir.",
              <>
                Après le retrait, contactez l&apos;épicerie, ou écrivez-nous depuis le <LegalLink href={`${routes.main.contact}?motif=probleme`}>formulaire de contact</LegalLink> (motif « Signaler un
                problème »), avec si possible une photographie nette du produit et de son étiquette, dans les meilleurs délais.
              </>,
              "Le remboursement ou la solution proposée est convenu avec l'épicerie, vendeur du produit.",
            ]}
          </Items>
          <LegalSubheading>Que se passe-t-il si une commande Click &amp; Collect n&apos;est pas retirée à temps ?</LegalSubheading>
          <Items>
            {[
              "La commande reste ouverte jusqu'à 24 heures après la fin du créneau de retrait, puis elle est annulée automatiquement et les produits sont remis en rayon.",
              "Rien n'est facturé pour une commande non retirée : l'autorisation éventuelle de votre carte est levée, car la carte n'est débitée qu'au retrait.",
            ]}
          </Items>
        </Step>
      </div>

      <LegalRule />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-3">
          <Icon name="shield" size={22} decorative />
          <div>
            <p className="font-semibold text-foreground-strong">Paiement par carte maîtrisé</p>
            <p className="text-xs text-muted-foreground">Votre carte est seulement autorisée à la commande, puis débitée au retrait pour les articles réellement remis.</p>
          </div>
        </div>
        <Link href={routes.main.contact} className="inline-flex items-center gap-1 text-sm font-semibold text-foreground-strong hover:underline">
          Nous contacter
          <Icon name="arrow-right" size={16} decorative />
        </Link>
      </div>
    </LegalDocument>
  );
}
