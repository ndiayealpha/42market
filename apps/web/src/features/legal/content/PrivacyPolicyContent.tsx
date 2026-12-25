import Link from "next/link";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { LEGAL_DOCUMENTS, LEGAL_ENTITY } from "@/src/config/legal-entity";
import { routes } from "@/src/lib/routing/routes";

import {
  LegalDocument,
  LegalEmail,
  LegalFields,
  LegalLead,
  LegalLink,
  LegalMeta,
  LegalNote,
  LegalP,
  LegalPill,
  LegalQuote,
  LegalRevision,
  LegalSection,
  LegalSubheading,
  LegalTerms,
  LegalText,
  LegalTitle,
  LegalToComplete,
  LegalToc,
} from "../LegalDocument";

const TOC = [
  { id: "responsable", label: "1. Responsable de traitement et contact" },
  { id: "donnees", label: "2. Données collectées" },
  { id: "finalites", label: "3. Finalités et bases légales" },
  { id: "paiement", label: "4. Paiement par carte" },
  { id: "destinataires", label: "5. Destinataires et prestataires" },
  { id: "conservation", label: "6. Durées de conservation" },
  { id: "droits", label: "7. Vos droits et réclamation CNIL" },
  { id: "cookies", label: "8. Cookies et stockage local" },
];

const COOKIES: Array<{ name: string; purpose: string; duration: string }> = [
  { name: "42m_session", purpose: "Cookie de session : vous reconnaître une fois connecté (identifiant, nom, e-mail et rôle de votre compte, signés).", duration: "30 jours, renouvelé à chaque visite" },
  { name: "42m_rt / 42m_at", purpose: "Jetons de connexion à nos services (renouvellement de session et accès de courte durée).", duration: "30 jours / environ 15 minutes" },
  { name: "42m_oauth", purpose: "Sécurise la connexion avec Google (posé uniquement pendant cette connexion).", duration: "10 minutes" },
  { name: "42m_active_shop", purpose: "Mémorise la boutique que vous gérez (espace commerçant uniquement).", duration: "1 an" },
];

const STORAGE: Array<{ name: string; purpose: string; duration: string }> = [
  { name: "42markets-user-location", purpose: "Lieu et rayon de recherche que vous avez choisis (ou estimés) pour afficher les épiceries proches.", duration: "Jusqu'à effacement des données du navigateur" },
  { name: "42markets-cart-lines / 42markets-cart-count / 42markets-cart-owner", purpose: "Contenu de votre cabas dans l'onglet en cours (votre cabas de compte est aussi enregistré sur nos serveurs).", duration: "Fermeture de l'onglet" },
  { name: "42markets-location-ip-tried / 42markets-onboarding", purpose: "Évite de répéter l'estimation de ville au cours d'une visite ; mémorise l'étape d'inscription et le pays du téléphone.", duration: "Fermeture de l'onglet" },
  { name: "mk-home-intro-dismissed", purpose: "Retient que vous avez fermé le bandeau d'introduction de l'accueil.", duration: "Jusqu'à effacement des données du navigateur" },
  { name: "42m.merchant.orderChime", purpose: "Espace commerçant : préférence du signal sonore des nouvelles commandes.", duration: "Jusqu'à effacement des données du navigateur" },
];

function StorageTable({ rows, caption }: { rows: Array<{ name: string; purpose: string; duration: string }>; caption: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border text-foreground-strong">
            <th scope="col" className="py-2.5 pr-4 font-semibold">
              Nom
            </th>
            <th scope="col" className="py-2.5 pr-4 font-semibold">
              Finalité
            </th>
            <th scope="col" className="py-2.5 font-semibold">
              Durée
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="border-b border-border align-top">
              <th scope="row" className="w-[26%] py-2.5 pr-4 font-mono text-[13px] font-semibold break-words text-foreground-strong">
                {row.name}
              </th>
              <td className="py-2.5 pr-4 text-foreground">{row.purpose}</td>
              <td className="w-[22%] py-2.5 text-muted-foreground">{row.duration}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Figma "Politique de Confidentialité & Gestion des Cookies" — what the platform really collects, with the retention periods the code defines (« À définir » otherwise). */
export function PrivacyPolicyContent() {
  const { company, dpo, emails, emailProvider, host, site } = LEGAL_ENTITY;
  const requestHref = emails.dpo ? `mailto:${emails.dpo}?subject=Demande%20RGPD` : `${routes.main.contact}?motif=autre`;

  return (
    <LegalDocument title="Politique de confidentialité">
      <LegalMeta>
        <LegalPill tone="dark">Règlement UE 2016/679 (RGPD)</LegalPill>
        <LegalPill tone="green">Hébergement en France</LegalPill>
        <LegalRevision version={LEGAL_DOCUMENTS.version} updatedAt={LEGAL_DOCUMENTS.updatedAt} />
      </LegalMeta>
      <LegalTitle>Politique de Confidentialité &amp; Gestion des Cookies</LegalTitle>
      <LegalLead>
        Chez {site.name}, vos données personnelles servent à faire fonctionner le service et à rien d&apos;autre. Cette page explique lesquelles nous traitons, pourquoi, pendant combien de temps et
        comment exercer vos droits, dans le respect du RGPD et des recommandations de la CNIL.
      </LegalLead>

      <div className="mt-8">
        <LegalToc items={TOC} />
      </div>

      <div className="mt-10 flex flex-col">
        <LegalSection id="responsable" title="1. Responsable de traitement et contact">
          <LegalP>Le traitement de vos données personnelles est mis en œuvre par la société qui exploite la marketplace {site.name} :</LegalP>
          <LegalFields
            items={[
              { label: "Société", value: <LegalText value={company.name} /> },
              { label: "Forme juridique", value: <LegalText value={company.legalForm} /> },
              { label: "Siège social", value: <LegalText value={company.registeredOffice} /> },
              { label: "Immatriculation", value: <LegalText value={company.registration} /> },
            ]}
          />
          <LegalP>
            Pour toute question relative à vos données ou pour exercer vos droits, adressez-vous à notre contact données personnelles
            {dpo.name ? <> (délégué à la protection des données : {dpo.name})</> : null} :
          </LegalP>
          <LegalQuote>
            <p className="text-sm text-muted-foreground">
              Courriel : <LegalEmail value={emails.dpo} />
            </p>
            <p className="text-sm text-muted-foreground">
              Courrier : <LegalText value={dpo.postalAddress ?? company.registeredOffice} />
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Vous pouvez aussi nous écrire depuis le <LegalLink href={`${routes.main.contact}?motif=autre`}>formulaire de contact</LegalLink>. Voir aussi les{" "}
              <LegalLink href={routes.main.legalNotice}>mentions légales</LegalLink>.
            </p>
          </LegalQuote>
        </LegalSection>

        <LegalSection id="donnees" title="2. Données collectées">
          <LegalP>
            Dans le respect du principe de minimisation (art. 5.1.c du RGPD), {site.name} ne collecte que les données nécessaires au service. Selon ce que vous utilisez :
          </LegalP>
          <LegalTerms
            items={[
              {
                label: "Compte et profil",
                text: "prénom, nom, adresse e-mail, numéro de téléphone (demandé à l'inscription), mot de passe (conservé uniquement sous forme chiffrée, algorithme Argon2id), préférences de notification et d'abonnement à la newsletter. Si vous vous connectez avec Google, nous recevons l'identifiant de votre compte Google, votre nom et votre adresse e-mail (périmètre « openid email profile »). Pour votre sécurité, nous enregistrons aussi la date et le navigateur de chaque session.",
              },
              {
                label: "Commandes et usage du service",
                text: "boutique, produits, quantités, créneau de retrait, mode de paiement, note éventuelle laissée à l'épicerie, code de retrait (QR et code à 6 chiffres), historique horodaté des étapes de la commande, cabas enregistré, favoris, notifications, avis sur une épicerie ou une recette (note et commentaire).",
              },
              {
                label: "Paiement par carte",
                text: "montants et références de la transaction chez Stripe. Nous ne recevons ni ne conservons le numéro, la date d'expiration ou le cryptogramme de votre carte.",
              },
              {
                label: "Localisation",
                text: "le lieu et le rayon que vous choisissez sont mémorisés dans votre navigateur. La position GPS de votre navigateur n'est utilisée que si vous l'autorisez (bouton « Autour de moi » ou autorisation déjà accordée au site) pour trouver les épiceries proches ; elle sert à la recherche et n'est pas enregistrée dans notre base de données. À votre première visite, votre adresse IP est lue pour estimer votre ville grâce à une base de données hébergée sur notre propre serveur (DB-IP) : elle n'est transmise à aucun tiers pour cela et n'est pas enregistrée. Les lieux que vous saisissez (ville, code postal, adresse) sont transmis par notre serveur à des services publics français de géocodage (Géoplateforme IGN / Base Adresse Nationale et geo.api.gouv.fr), sans votre adresse IP.",
              },
              {
                label: "Formulaires sans compte",
                text: "contact (nom, téléphone, motif, message, épicerie concernée), recommandation d'une épicerie (nom, quartier, adresse, spécialités, raison, coordonnées de la boutique, et votre e-mail si vous souhaitez être prévenu), liste d'attente « une épicerie près de chez moi » (e-mail, code postal et commune, profil client ou commerçant), newsletter (e-mail). Les inscriptions à la liste d'attente et à la newsletter sont confirmées par un e-mail (double adhésion).",
              },
              {
                label: "Cartes intégrées",
                text: "la page de suivi d'une commande (et le profil de la boutique dans l'espace commerçant) affiche une carte Google Maps : l'affichage de cette carte fait appel à Google, qui peut recevoir votre adresse IP et des informations sur votre navigateur.",
              },
              {
                label: "Commerçants",
                text: "pour ouvrir une boutique : nom du responsable, e-mail, téléphone, SIRET, extrait Kbis déposé, coordonnées de l'épicerie ; les informations d'identité et bancaires exigées pour le paiement par carte sont saisies directement chez Stripe.",
              },
              {
                label: "Statistiques d'affichage",
                text: "le nombre d'affichages et de clics des blocs promotionnels de l'accueil est compté par jour et par zone, sans identifiant, sans adresse IP et sans position conservée.",
              },
            ]}
          />
        </LegalSection>

        <LegalSection id="finalites" title="3. Finalités et bases légales du traitement" reference="Art. 6 RGPD">
          <LegalP>Chaque traitement repose sur un fondement prévu par l&apos;article 6 du RGPD :</LegalP>
          <LegalTerms
            items={[
              {
                label: "Exécution du contrat (art. 6.1.b)",
                text: "création et gestion du compte, passage et suivi des commandes, retrait en boutique, paiement, notifications liées à une commande (« commande prête », rappel, annulation), assistance.",
              },
              {
                label: "Consentement (art. 6.1.a)",
                text: "position GPS de votre navigateur, notifications du navigateur (web push), newsletter et liste d'attente. Vous pouvez retirer votre consentement à tout moment (réglages du navigateur, réglages de notification du compte, lien de désinscription de chaque e-mail).",
              },
              {
                label: "Obligation légale (art. 6.1.c)",
                text: "conservation des pièces et données de commande nécessaires aux obligations comptables et fiscales, réponse aux demandes des autorités.",
              },
              {
                label: "Intérêt légitime (art. 6.1.f)",
                text: "sécurité du service et prévention des abus et de la fraude (limitation du nombre de requêtes par adresse IP, suivi des sessions), estimation de votre ville à la première visite, statistiques agrégées d'affichage des promotions.",
              },
            ]}
          />
        </LegalSection>

        <LegalSection id="paiement" title="4. Paiement par carte">
          <LegalP>
            Le paiement par carte est opéré par <strong>Stripe</strong> (Stripe Payments Europe, Ltd, Irlande), sur une page de paiement hébergée par Stripe. {site.name} n&apos;a jamais accès à
            votre numéro de carte. Le paiement est encaissé directement sur le compte Stripe de l&apos;épicerie, qui est le vendeur ; Stripe traite vos données de paiement pour son propre compte
            dans le cadre de ses obligations (sécurité, lutte contre la fraude et le blanchiment) selon sa politique de confidentialité (
            <LegalLink href="https://stripe.com/fr/privacy">stripe.com/fr/privacy</LegalLink>). Vous pouvez aussi régler sur place, sans aucun paiement en ligne.
          </LegalP>
        </LegalSection>

        <LegalSection id="destinataires" title="5. Destinataires et prestataires">
          <LegalP>{site.name} ne vend pas vos données et ne les cède à aucun annonceur. Elles sont communiquées uniquement à ceux qui en ont besoin :</LegalP>
          <LegalTerms
            items={[
              {
                label: "L'épicerie que vous avez choisie",
                text: "votre prénom et l'initiale de votre nom, le contenu et le créneau de votre commande, votre note éventuelle et le code de retrait. Votre téléphone et votre e-mail ne lui sont pas communiqués.",
              },
              { label: "Les équipes habilitées de 42 Markets", text: "pour l'assistance, le traitement des messages, la modération des avis et l'administration de la plateforme (elles peuvent voir votre compte, vos commandes et vos messages)." },
              {
                label: "Prestataires techniques",
                text: (
                  <>
                    hébergement sur serveur privé virtuel en France ({host.name}) ; Stripe (paiement) ; Google (connexion avec Google, cartes intégrées) ; prestataire d&apos;envoi des e-mails
                    transactionnels ({emailProvider ?? <LegalToComplete />}) ; services de notification des navigateurs si vous activez les notifications web ; services publics de géocodage et
                    d&apos;annuaire des entreprises (IGN, geo.api.gouv.fr, recherche-entreprises.api.gouv.fr pour les commerçants).
                  </>
                ),
              },
            ]}
          />
          <LegalNote>
            Certains de ces prestataires (notamment Stripe et Google) peuvent traiter des données en dehors de l&apos;Union européenne ; ces transferts sont encadrés par les mécanismes prévus par le
            RGPD (décision d&apos;adéquation ou clauses contractuelles types).
          </LegalNote>
        </LegalSection>

        <LegalSection id="conservation" title="6. Durées de conservation" reference="Art. 5.1.e RGPD">
          <LegalP>Les données sont conservées pendant des durées proportionnées à leur finalité. Les durées ci-dessous sont celles réellement appliquées par le service ; « À définir » signale une durée qui n&apos;est pas encore arrêtée.</LegalP>
          <LegalTerms
            items={[
              { label: "Compte actif", text: <>tant que le compte existe. La suppression automatique d&apos;un compte inactif n&apos;est pas mise en place aujourd&apos;hui. Durée d&apos;inactivité avant suppression : <LegalToComplete label="À définir" /></>,
              },
              {
                label: "Suppression du compte à votre demande",
                text: "vos informations personnelles (nom, e-mail, téléphone, notes de commande, commentaires d'avis, abonnements aux notifications, favoris, cabas, sessions) sont effacées immédiatement. Les commandes passées restent enregistrées pour la comptabilité de l'épicerie, rattachées à un compte anonymisé « Compte supprimé ».",
              },
              { label: "Commandes et pièces de vente", text: <>durée de conservation des commandes anonymisées : <LegalToComplete label="À définir" /></> },
              { label: "Sessions de connexion", text: "30 jours, renouvelés à chaque visite ; jeton d'accès d'environ 15 minutes ; liens de vérification d'e-mail et de réinitialisation de mot de passe valables 1 heure." },
              {
                label: "Newsletter et liste d'attente",
                text: <>une inscription non confirmée est supprimée après 30 jours (lien de confirmation valable 7 jours). Après désinscription, l&apos;adresse est conservée avec la date de désinscription pour attester du retrait de votre consentement. Durée de conservation de cette trace : <LegalToComplete label="À définir" /></>,
              },
              { label: "Messages du formulaire de contact et recommandations d'épicerie", text: <>durée de conservation : <LegalToComplete label="À définir" /></> },
              { label: "Journaux techniques du serveur", text: <>durée de conservation : <LegalToComplete label="À définir" /></> },
              { label: "Sauvegardes", text: "sauvegarde quotidienne de la base et des fichiers, conservée 14 jours par défaut (durée paramétrable) : une donnée supprimée peut y subsister jusqu'à ce terme." },
            ]}
          />
        </LegalSection>

        <LegalSection id="droits" title="7. Vos droits et réclamation CNIL" reference="Art. 15 à 22 RGPD">
          <LegalP>Vous disposez des droits suivants sur vos données :</LegalP>
          <LegalTerms
            items={[
              { label: "Accès et portabilité", text: "téléchargez toutes vos données au format JSON depuis la page Sécurité de votre compte (« Télécharger mes données »)." },
              { label: "Rectification", text: "modifiez votre nom, votre téléphone et vos préférences depuis « Modifier mon profil »." },
              { label: "Effacement", text: "supprimez votre compte depuis la page Sécurité de votre compte, après confirmation par mot de passe, sous réserve des conservations obligatoires décrites plus haut." },
              { label: "Limitation et opposition", text: "demandez-nous de geler un traitement ou opposez-vous à un traitement fondé sur l'intérêt légitime, en nous écrivant." },
              { label: "Retrait du consentement", text: "désactivez les notifications web, la newsletter ou la position du navigateur à tout moment." },
            ]}
          />
          <div className="flex flex-wrap gap-3 print:hidden">
            <Link href={routes.main.security} className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-foreground-strong hover:bg-mk-blush">
              <Icon name="shield" size={16} decorative />
              Ouvrir la page Sécurité de mon compte
            </Link>
          </div>
          <LegalP>
            Pour toute autre demande, écrivez-nous (<LegalEmail value={emails.dpo} /> ou le <LegalLink href={`${routes.main.contact}?motif=autre`}>formulaire de contact</LegalLink>) : nous répondons
            dans un délai d&apos;un mois à compter de la réception de votre demande (article 12 du RGPD). En cas de désaccord persistant, vous pouvez introduire une réclamation auprès de la CNIL
            (Commission Nationale de l&apos;Informatique et des Libertés), 3 Place de Fontenoy, TSA 80715, 75334 Paris Cedex 07 (<LegalLink href="https://www.cnil.fr">www.cnil.fr</LegalLink>).
          </LegalP>
        </LegalSection>

        <LegalSection id="cookies" title="8. Politique relative aux cookies et au stockage local" reference="Art. 82 loi Informatique et Libertés">
          <LegalP>
            {site.name} ne dépose que des cookies et des données de stockage local <strong>strictement nécessaires</strong> au service demandé, ou choisis par vous : ils sont exemptés de
            consentement et aucun bandeau de choix n&apos;est donc affiché. Le site n&apos;utilise ni outil de mesure d&apos;audience, ni cookie publicitaire, ni bouton de réseau social.
          </LegalP>
          <LegalSubheading>Cookies</LegalSubheading>
          <StorageTable rows={COOKIES} caption="Cookies déposés par 42 Markets" />
          <LegalSubheading>Stockage local du navigateur</LegalSubheading>
          <StorageTable rows={STORAGE} caption="Données enregistrées dans le navigateur" />
          <LegalNote>
            Si vous activez les notifications web, un service worker est enregistré dans votre navigateur pour les afficher. Les services tiers intégrés au site (carte Google Maps sur le suivi
            de commande, connexion avec Google) appliquent leurs propres règles de cookies. Vous pouvez à tout moment supprimer cookies et données du site depuis les réglages de votre
            navigateur ; vous serez alors déconnecté.
          </LegalNote>
          <div className="mt-2 flex flex-wrap gap-3 print:hidden">
            <a href={requestHref} className="inline-flex items-center gap-2 rounded-lg bg-foreground-strong px-4 py-2.5 text-sm font-semibold text-white">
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
            <p className="font-heading text-lg font-bold">Notre engagement</p>
            <p className="mt-1 max-w-[560px] text-sm leading-relaxed text-white/80">
              {site.name} est conçu pour soutenir les épiceries de proximité. Nous ne revendons pas vos données, nous ne faisons pas de publicité ciblée et nous n&apos;utilisons aucun traceur
              publicitaire.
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
