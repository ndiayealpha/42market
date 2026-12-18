import Link from "next/link";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { routes } from "@/src/lib/routing/routes";

import { LegalDocument, LegalLead, LegalLink, LegalP, LegalQuote, LegalSection, LegalTerms, LegalTitle } from "../LegalDocument";

/** Figma "Politique de Confidentialité & Gestion des Cookies". */
export function PrivacyPolicyContent() {
  return (
    <LegalDocument title="Politique de confidentialité">
      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-[#2f4a3a] px-3 py-1 font-semibold text-white">Règlement UE 2016/679 (RGPD)</span>
        <span className="rounded-full bg-[#e9e3c9] px-3 py-1 font-semibold text-[#5b5530]">Hébergement 100% Union Européenne</span>
        <span className="text-muted-foreground">Dernière révision : Août 2026</span>
      </div>
      <LegalTitle>Politique de Confidentialité &amp; Gestion des Cookies</LegalTitle>
      <LegalLead>
        Chez 42 Markets, le respect de vos données personnelles est aussi fondamental que la fraîcheur et la qualité de nos circuits courts. Nous garantissons une transparence absolue sur nos
        traitements de données, dans le respect strict des directives de la CNIL et du RGPD.
      </LegalLead>

      <div className="mt-10 flex flex-col">
        <LegalSection id="responsable" title="1. Identité du Responsable de Traitement et Coordonnées DPO">
          <LegalP>
            Le présent traitement de données personnelles est mis en œuvre par la société opératrice de la marketplace <strong>42 Markets SAS</strong>, immatriculée au Registre du Commerce et
            des Sociétés de Saint-Étienne sous le numéro SIREN 924 812 402, dont le siège social est situé au sein du quartier Manufacture, 42000 Saint-Étienne, France.
          </LegalP>
          <LegalP>
            Pour toute question relative à la protection de vos données ou pour l&apos;exercice de vos droits fondamentaux, vous pouvez vous adresser directement à notre Délégué à la Protection
            des Données (DPO) :
          </LegalP>
          <LegalQuote>
            <p className="font-semibold text-foreground-strong">Cabinet de Conformité &amp; DPO 42 Markets</p>
            <p className="text-sm text-muted-foreground">
              Courriel : <LegalLink href="mailto:dpo@42markets.com">dpo@42markets.com</LegalLink> — Saint-Étienne (42000)
            </p>
          </LegalQuote>
        </LegalSection>

        <LegalSection id="donnees" title="2. Données Collectées">
          <LegalP>
            Dans le strict respect du principe de minimisation (Art. 5.1.c du RGPD), 42 Markets veille à ne collecter que les éléments indispensables à l&apos;exécution de nos services
            maraîchers et d&apos;alimentation locale :
          </LegalP>
          <LegalTerms
            items={[
              {
                label: "Création de compte & Profil client",
                text: "nom, prénom, adresse e-mail, numéro de téléphone portable (strictement requis pour notifier la mise à disposition des commandes fraîches au créneau de retrait sélectionné) et mot de passe chiffré via l'algorithme robuste Argon2id.",
              },
              {
                label: "Géolocalisation éphémère pour le Click & Collect",
                text: "code postal ou géolocalisation ponctuelle éphémère transmise avec votre accord navigateur afin de vous restituer les étals et producteurs situés à moins de 25 km. Aucun traçage de vos déplacements continus n'est opéré ni conservé.",
              },
              {
                label: "Commandes et facturation",
                text: "sélection des denrées artisanales, créneaux de retrait en magasin ou marché, montants facturés, historique des transactions et correspondance nécessaire au suivi logistique.",
              },
            ]}
          />
        </LegalSection>

        <LegalSection id="finalites" title="3. Finalités et Bases Légales du Traitement">
          <LegalP>Chaque traitement opéré par 42 Markets repose sur un fondement juridique explicite prévu par l&apos;article 6 du RGPD :</LegalP>
          <LegalTerms
            items={[
              { label: "Exécution contractuelle (Art. 6.1.b)", text: "gestion de vos réservations en Click & Collect, transmission du récapitulatif de commande aux artisans et remise du cabas." },
              { label: "Consentement exprès (Art. 6.1.a)", text: "géolocalisation ponctuelle de proximité pour l'affichage de la carte interactive des marchés et enregistrement facultatif de préférences régionales." },
              { label: "Obligation légale (Art. 6.1.c)", text: "émission des pièces comptables, facturation légale et archivage des justificatifs d'achat prévus par le Code de commerce." },
              { label: "Intérêt légitime (Art. 6.1.f)", text: "prévention de la fraude aux paiements, sécurisation des protocoles d'échanges et audits de performance technique." },
            ]}
          />
        </LegalSection>

        <LegalSection id="paiement" title="4. Non-conservation des Coordonnées Bancaires">
          <LegalP>
            42 Markets applique une politique rigoureuse de non-détention des données financières. Nous n&apos;avons à aucun moment accès à votre numéro complet de carte bancaire, date
            d&apos;expiration ou cryptogramme visuel (CVV).
          </LegalP>
          <LegalP>
            La collecte, la sécurisation et le débit sont intégralement délégués à notre prestataire certifié PCI-DSS Niveau 1, <strong>Stripe Payments Europe Ltd (Irlande)</strong>, via son
            protocole Stripe Connect. Seuls un jeton cryptographique chiffré (token) et les quatre derniers chiffres de la carte sont conservés à des fins exclusives d&apos;affichage pour
            l&apos;acheteur.
          </LegalP>
        </LegalSection>

        <LegalSection id="destinataires" title="5. Destinataires des Données">
          <LegalP>
            Vos données ne font l&apos;objet d&apos;aucune vente ou cession publicitaire. Elles sont transmises exclusivement aux acteurs indispensables au cycle de votre commande :
          </LegalP>
          <LegalTerms
            items={[
              {
                label: "Les artisans et épiciers partenaires",
                text: "communication restreinte aux éléments strictement nécessaires à l'emballage et à la remise du cabas (nom, prénom, numéro d'appel et détail des denrées commandées).",
              },
              { label: "Les équipes internes habilitées de 42 Markets", text: "pour l'assistance client, les réclamations et la médiation relative à la fraîcheur des produits." },
              {
                label: "Les hébergeurs et sous-traitants techniques certifiés UE",
                text: "infrastructures cloud souveraines situées en France (OVHcloud, Gravelines) et services d'envoi transactionnel conformes aux exigences européennes.",
              },
            ]}
          />
        </LegalSection>

        <LegalSection id="conservation" title="6. Durée de Conservation des Données">
          <LegalP>Les données personnelles sont conservées pendant des durées proportionnées aux finalités pour lesquelles elles ont été collectées :</LegalP>
          <LegalTerms
            items={[
              { label: "Comptes inactifs", text: "suppression irréversible après 3 ans d'inactivité totale constatée." },
              { label: "Factures et justificatifs comptables", text: "10 ans, conformément aux prescriptions impératives de l'article L123-22 du Code de commerce." },
              { label: "Journaux techniques de connexion et adresses IP anonymisées", text: "12 mois glissants à compter de leur enregistrement." },
              { label: "Traceurs et choix de consentement cookies", text: "6 mois, conformément aux recommandations de la CNIL." },
            ]}
          />
        </LegalSection>

        <LegalSection id="droits" title="7. Droits des Personnes et Réclamation CNIL">
          <LegalP>Conformément aux dispositions des articles 15 à 22 du RGPD, vous disposez à tout moment d&apos;un contrôle direct sur l&apos;ensemble de vos données :</LegalP>
          <LegalTerms
            items={[
              { label: "Droit d'accès et de rectification", text: "consultation de l'intégralité de vos informations et correction immédiate de toute inexactitude." },
              { label: "Droit à l'effacement (droit à l'oubli)", text: "suppression de votre profil sous réserve des impératifs légaux de conservation comptable." },
              { label: "Droit à la limitation et d'opposition", text: "gel ponctuel du traitement ou refus motivé d'une utilisation fondée sur l'intérêt légitime." },
              { label: "Droit à la portabilité", text: "restitution de vos historiques et profils sous format lisible par machine (JSON ou CSV standardisé)." },
            ]}
          />
          <LegalP>
            Pour faire valoir ces droits, adressez votre demande à <LegalLink href="mailto:dpo@42markets.com">dpo@42markets.com</LegalLink>. Une réponse personnalisée vous est garantie dans un
            délai légal de 30 jours calendaires ouvrés. En cas de désaccord persistant, vous conservez le droit d&apos;introduire une réclamation auprès de la CNIL (Commission Nationale de
            l&apos;Informatique et des Libertés) : 3 Place de Fontenoy, 75007 Paris (<LegalLink href="https://www.cnil.fr">www.cnil.fr</LegalLink>).
          </LegalP>
        </LegalSection>

        <LegalSection id="cookies" title="8. Politique Relative aux Cookies et Traceurs">
          <LegalP>
            Lors de votre navigation sur 42 Markets, des traceurs peuvent être déposés sur votre terminal. Conformément aux directives de la CNIL, aucun traceur facultatif n&apos;est déclenché
            sans votre autorisation expresse :
          </LegalP>
          <LegalTerms
            items={[
              {
                label: "Cookies techniques strictement nécessaires",
                text: "maintien de votre panier d'achat en cours, sécurisation de la session authentifiée (42m_session) et mémorisation de vos choix de confidentialité (42m_consent). Ces traceurs sont exemptés de consentement.",
              },
              {
                label: "Mesure d'audience respectueuse (Matomo)",
                text: "statistiques de fréquentation globale et détection d'erreurs d'affichage configurées en stricte exemption CNIL (anonymisation d'adresse IP sans recoupement de données tierces ni profilage commercial).",
              },
              { label: "Préférences locales optionnelles", text: "mémorisation de vos marchés et terroirs favoris de la Loire (42), soumise à votre consentement exprès préalable." },
            ]}
          />
          <div className="mt-2 flex flex-wrap gap-3 print:hidden">
            <a href="mailto:dpo@42markets.com?subject=Demande%20RGPD" className="inline-flex items-center gap-2 rounded-lg bg-foreground-strong px-4 py-2.5 text-sm font-semibold text-white">
              <Icon name="mail" size={16} decorative />
              Formuler une demande RGPD
            </a>
          </div>
        </LegalSection>
      </div>

      <aside className="mt-12 flex flex-col gap-5 rounded-2xl bg-[#3b2a22] p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="flex gap-3">
          <Icon name="shield" size={24} decorative />
          <div>
            <p className="font-heading text-lg font-bold">Notre Engagement Éthique &amp; Citoyen</p>
            <p className="mt-1 max-w-[560px] text-sm leading-relaxed text-white/80">
              42 Markets est conçu pour revivifier le tissu commercial local de notre département et soutenir nos artisans maraîchers, fromagers et bouchers. Nous n&apos;adoptons aucune
              technique de profiling intrusif, aucune revente publicitaire et aucun traceur tiers de réseaux sociaux.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-2 print:hidden">
          <a href="#haut-de-page" className="rounded-lg bg-white px-4 py-2 text-center text-sm font-semibold text-[#3b2a22]">
            Retour en haut de page ↑
          </a>
          <Link href={routes.main.contact} className="rounded-lg border border-white/30 bg-black/20 px-4 py-2 text-center text-sm font-semibold text-white">
            Contacter le support client
          </Link>
        </div>
      </aside>
    </LegalDocument>
  );
}
