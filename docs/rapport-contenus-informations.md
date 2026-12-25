# Rapport — pages légales et pages d'information (maquettes Figma vs réalité de la plateforme)

Date : 25/12/2026 · branche `feat/home-redesign` · non commité.

Principe appliqué : la maquette fournit la mise en page ; le **contenu** n'est gardé que s'il est vrai dans le code (preuves `fichier:ligne` dans les parties détaillées). Ce qui est faux a été reformulé ou supprimé ; ce qui est inconnu s'affiche « À compléter ».

## Synthèse — ce que vous devez faire

### 1. Informations à fournir (affichées « À compléter » tant qu'elles manquent)
Toutes centralisées dans `apps/web/src/config/legal-entity.ts` (25 champs + 5 durées de conservation) :
- forme juridique, capital, SIREN/SIRET, RCS ou RNE, n° TVA (ou mention « TVA non applicable, art. 293 B du CGI ») ;
- adresse du siège, nom du directeur de la publication ;
- e-mails légal / DPO / support (aucune adresse n'a été inventée) ;
- médiateur de la consommation désigné (obligatoire) ;
- durées de conservation des données (comptes, commandes, contacts, logs, newsletter).
Pages d'information : photo et histoire des fondateurs, phrase « Pensé par et pour la diaspora », contenu « connaissance du marché » de la FAQ.

### 2. Supprimé ou corrigé car faux (principaux)
| Affirmation des maquettes | Réalité (code) |
|---|---|
| Livraison du dernier kilomètre, chaîne du froid, logisticiens | Retrait en épicerie uniquement |
| Commissions 12 % / 8 %, abonnement 29 €/mois | Un seul taux réglable en admin (`platformFeePercent`, défaut 1 %, 0–20 %), cartes uniquement |
| Séquestre des fonds | Paiement direct sur le compte Stripe de l'épicerie, carte débitée au retrait |
| Code PIN à 4 chiffres | 6 chiffres |
| Reversements J+7, Factur-X, « moins de 48 h ouvrées », « 2 h » | Aucun délai garanti dans le code |
| Bouton « Signaler un incident » | N'existe pas → formulaire de contact, motif « problème » |
| Algorithmes / « Substitution intelligente » | N'existe pas |
| Scaleway (CDN) | Hébergement OVH uniquement |
| Ria / Western Union, Rungis, coopératives, livraison en pilote | Aucun fondement |
| « 500+ épiceries », « 10 000+ produits », « des milliers de familles », « +60 % », « partout en France » | Compteurs réels (API) ou retirés |
| Valeurs inventées d'un ancien commit (SIREN 924 812 402, adresses `@42markets.com`) | Retirées |

### 3. Points à faire valider par un juriste
- Acceptation des CGU seulement à l'inscription, sans horodatage ni version enregistrée.
- Aucun médiateur de la consommation désigné.
- Carte Google Maps (iframe) chargée sans consentement cookies.
- Aucun champ allergène structuré sur les produits (règlement INCO) : l'information repose sur l'épicerie.
- Statut de place de marché (L.111-7, DSA), droit de rétractation sur denrées périssables, responsabilité de l'épicerie.

### 4. Encore faux ailleurs dans le site (hors maquettes, à corriger)
- `apps/web/app/main/commercants/ouvrir-une-boutique/page.tsx:8` (méta) : « reversé à J+7 », « mise en ligne en moins de 48h ».
- `apps/web/src/features/merchant/merchant-onboarding.constants.ts:98` et `:114` (FAQ commerçants), plus « Traçabilité DGCCRF », « zéro perte », « Aucun paiement ne transite par 42 Markets ».
- `docs/stripe-connect.md:7` : commission « fixe de 1 % » alors qu'elle est réglable.

### 5. Décision attendue
- Bloc « Prêt à retrouver les saveurs » sur À propos : conservé alors qu'absent de la maquette — garder ou retirer ?

---

# Rapport — intégration des pages légales 42 Markets

Date : 25 décembre 2026. Branche `feat/home-redesign`, **rien n'est commité**, aucune écriture en base, aucune migration, `.env` / `.env.prod` / `.env.preprod` jamais lus (seulement `*.example`), serveurs 3000/3001/4000 non touchés.

Six maquettes traitées (SVG dans `/Users/alpha/Documents/figma/`) :

| # | Maquette | Page / composant | Route |
|---|---|---|---|
| 1 | Mentions Légales | `src/features/legal/content/LegalNoticeContent.tsx` (nouveau) | `/main/mentions-legales` |
| 2 | CGU & CGV | `TermsOfSaleContent.tsx` | `/main/conditions-generales-de-vente` |
| 3 | Confidentialité & RGPD (+ cookies) | `PrivacyPolicyContent.tsx` | `/main/politique-de-confidentialite` (`/main/gestion-des-cookies` redirige vers `#cookies`) |
| 4 | Informations alimentaires | `FoodInformationContent.tsx` | `/main/informations-alimentaires` |
| 5 | `Main.svg` — CGV vendeurs | `SellerTermsContent.tsx` | conditions vendeurs |
| 6 | `Main (1).svg` — Médiation & rétractation | `MediationContent.tsx` | médiation |

Principe : la maquette fournit la mise en page (badges article de loi, sommaire, tableaux, encadrés) ; **le fond est celui du code**. Tout ce qui n'a pas de preuve dans le code a été retiré ou reformulé. Aucune valeur d'identité n'est inventée : tout passe par `apps/web/src/config/legal-entity.ts`, valeur `null` = tag visible « À compléter » (`data-legal-missing`).

Un état antérieur du dépôt (commit `8bdd757`) avait intégré les maquettes littéralement, avec des valeurs inventées (SIREN 924 812 402, dpo@/support@/legal@42markets.com, adresses…). Elles sont toutes retirées (aucune adresse e-mail en `@42markets.*` n'existe ailleurs dans le code : grep vide hors pages légales).

Fichiers de code touchés (hors tests) : `src/config/legal-entity.ts` (nouveau), `src/features/legal/LegalDocument.tsx` (briques : `LegalSection reference`, `LegalPill`, `LegalToComplete`, `LegalText`, `LegalEmail`, `LegalFields`, `LegalColumns`, `LegalToc`, `LegalRevision`), les 6 `*Content.tsx`, `app/main/mentions-legales/page.tsx`, `app/main/informations-alimentaires/page.tsx` (meta sans « chaîne du froid »), `src/lib/routing/routes.ts` (commentaire), suppression de `LegalPageTemplate.tsx` (devenu inutilisé). Les fichiers FAQ / À propos / Comment ça marche / home (autre agent) n'ont pas été modifiés par moi.

---

## 0. Les six points signalés par le coordinateur — verdict avec preuves

| Point | Verdict | Preuve dans le code |
|---|---|---|
| **Commissions 12 % (Starter) / 8 % (Pro) + 29 €/mois** | **Faux. Retiré.** Aucun palier, aucun abonnement, aucun chiffre 12/8 % dans le code. | La commission est le champ `platformFeePercent` de la commande, **gelé à la création** : `apps/api/src/orders/orders.service.ts:144` (`platformFeePercent: rules.commissionPercent`), uniquement pour les commandes carte. Le taux vient des règles plateforme éditables par l'admin (table `platform_settings`) : `packages/db/prisma/schema.prisma:1228` (`@default(1)`), migration `20261213200000_platform_settings/migration.sql:10` (`DEFAULT 1`), bornes `packages/contracts/src/platform-rules.ts:14` (0 à 20 %). Commission prélevée à la capture, au retrait : `apps/api/src/payments/payment-gateway.ts:83-86,256-259` (`application_fee_amount`) et `payments.service.ts:206-211`. Le taux vu par le commerçant s'affiche dans `MerchantPayoutsView.tsx:185` (« par commande payée par carte »). Le champ `plan` (`decouverte/pro/business`, `packages/contracts/src/shops.ts:138`, défaut `decouverte` dans `MerchantApplicationForm.tsx:39`) est du texte stocké, sans tarification. → les conditions vendeurs **ne donnent aucun chiffre** et renvoient au taux affiché dans l'espace commerçant. |
| **PIN à 4 chiffres** | **Faux. Corrigé : 6 chiffres.** | Génération `orders.service.ts:101` (`randomInt(100_000, 1_000_000)`), validation `packages/contracts/src/merchant.ts:414` et `:438` (`/^\d{6}$/`, « Le code de retrait comporte 6 chiffres. »), saisie numérique dans `MerchantOrderPickupTemplate.tsx:106-108`. |
| **Séquestre / « Séquestre bancaire garanti » / « fonds séquestrés via Stripe Connect »** | **Faux. Retiré.** | Paiements **directs** sur le compte Stripe de l'épicerie (`docs/stripe-connect.md:5-8`), carte seulement **autorisée** (`capture_method: "manual"`, `payment-gateway.ts:68,220`) puis débitée au retrait pour le montant réellement remis. 42 Markets ne détient jamais les fonds : aucun compte de cantonnement, aucun ACPR. grep `séquestre|escrow|cantonnement` : vide dans `apps/`, `packages/`, `docs/`. Reformulé : « carte autorisée puis débitée au retrait, sur le compte Stripe de l'épicerie ». |
| **Bouton « Signaler un incident » (Mon Cabas > Signaler un incident)** | **Inexistant. Retiré.** | grep `signaler un incident` : aucun résultat dans `apps/web`. Ce qui existe : le formulaire de contact avec le motif « Signaler un problème » (`apps/api/src/contact/contact.service.ts:15`, `apps/web/src/domain/contact.ts:12`, lien `?motif=probleme` dans `faq.mock.ts:66`) ; et côté commerçant, « Signaler un problème » = lien **refus** de commande (`MerchantOrderRowMenu.tsx:54`). Les pages renvoient donc au formulaire de contact (motif problème). Pas de « Mon Compte > Réclamation » non plus (grep vide). |
| **Reversements à J+7** | **Faux (aucune logique de reversement dans le code). Retiré.** | grep `J+7`, `factur-x` : aucun code. Les virements sont gérés par **Stripe** sur le compte de l'épicerie (`payoutsEnabled` seulement : `payment-gateway.ts:34,156`, `docs/stripe-connect.md:8,75-81`). Les conditions vendeurs disent « selon le calendrier de votre compte Stripe ». **Hors périmètre mais faux aussi** : la méta-description `app/main/commercants/ouvrir-une-boutique/page.tsx:8` annonce « reversé à J+7 … Mise en ligne en moins de 48h » (à corriger par l'agent propriétaire de cette page). |
| **« Moins de 48 heures ouvrées »** (réponse médiation) **et « 2 heures ouvrées »** (point DSA, CGU) | **Aucun SLA dans le code. Retirés.** | Aucun délai de réponse support n'est codé ni documenté (grep `48 ?h`, `heures ouvrées` : seulement la méta de la page commerçants ci-dessus et un libellé de démo « Récolté sous 48h »). Remplacé par « dans les meilleurs délais » / pas de délai chiffré. Seul délai vérifié repris : droits RGPD, « un mois » (art. 12 RGPD). |

---

## 1. Mentions légales — `LegalNoticeContent.tsx`

### (1) Intégré tel quel (mise en page et clauses génériques vraies)
- En-tête avec badges « Obligatoire LCEN art. 6 » / version / « Régime France / UE », actions imprimer + courriel + contact données.
- Structure en 7 sections avec badge article de loi : 1 Éditeur (Art. 6-III-1 LCEN), 2 Directeur de la publication (Art. 93-2 loi du 29/07/1982), 3 Hébergement, 4 Statut de marketplace (Art. L.111-7 C. conso & DSA), 5 Propriété intellectuelle (art. L.335-2 CPI), 6 Données personnelles (RGPD 2016/679, loi du 6 janvier 1978), 7 Crédits.
- Qualification d'opérateur de plateforme en ligne : contrat de vente conclu **entre le client et l'épicerie** ; l'épicerie seule responsable de la conformité, des DLC, de l'exactitude des allergènes (INCO) et des prix (cohérent avec `docs/stripe-connect.md:5-8` : l'épicier est le vendeur).
- Droits d'accès/rectification/limitation/opposition/effacement ; réclamation CNIL (www.cnil.fr).
- Marques et logos des épiceries restent à leurs titulaires.

### (2) Intégré reformulé
| Avant (maquette) | Après | Pourquoi |
|---|---|---|
| « Hébergement exclusivement sur le territoire de l'UE… **Souveraineté 100 % UE** » ; hébergeur primaire OVHcloud « Localisation Datacenter : Paris DC5 », option « CDN & stockage froid » Scaleway | « Hébergement sur serveur privé virtuel (VPS) OVHcloud, en France » ; **aucun datacenter nommé** ; sous-traitants tiers listés à part (Stripe, Google, e-mail, DB-IP/BAN/geo.api) | Hébergement prod = VPS OVH (mémoire projet « Prod hosting »), pas de Scaleway dans le code. « 100 % UE » est faux : Stripe (Irlande/États-Unis), Google (connexion, cartes). |
| « Clause de non-transfert extra-communautaire : aucune donnée… transférée hors EEE » | Supprimée (note sur les prestataires tiers) | Non vérifiable et contredite par Google/Stripe. |
| « 42 Markets intervient en qualité de **mandataire technique** pour la collecte des paiements et l'acheminement des commandes via ses **partenaires logisticiens agréés pour la chaîne du froid** » | « 42 Markets n'est pas partie à la vente ; elle perçoit une commission sur les paiements par carte ; **retrait en boutique uniquement** » | `FEATURE_FLAGS.homeDelivery = false` (`apps/web/src/config/feature-flags.ts:7`) ; aucune logistique ni chaîne du froid dans le code ; la plateforme n'encaisse pas pour le compte de l'épicier (paiement direct). |
| Adresse CNIL « 3 Place de Fontenoy, 75007 Paris » | « 3 Place de Fontenoy, TSA 80715, 75334 Paris Cedex 07 » | Adresse postale officielle complète. |
| DPO « Cabinet de Conformité 42 Markets, dpo@42markets.com » | Bloc `LegalFields` (interlocuteur / courriel) rempli depuis la config | Aucun DPO ni adresse n'existe dans le code. |
| Date « Version 1.0 — MVP Août 2026 » | « Version 1.0 », mise à jour « 25 décembre 2026 » (constantes `LEGAL_DOCUMENTS`) | Date et version à ajuster par l'équipe (voir §8). |

### (3) Retiré
| Citation maquette | Raison / preuve |
|---|---|
| « 42 MARKETS MICRO ENTREPRISE » ; capital « 10 000,00 € (entièrement souscrit) » « MONTANT PROVISOIRE » | Aucune donnée société dans le code ; une micro-entreprise n'a pas de capital social (incohérent). Valeur `null`. |
| « 42 Cours Fauriel, 42100 Saint-Étienne » comme siège social « À CONFIRMER » | Adresse présente dans le footer du site (`Footer.constants.ts:39`) mais **jamais confirmée comme siège** : laissée `null` dans la config (à recopier si confirmée). |
| « RCS Saint-Étienne B XXX XXX XXX », « SIRET XXX… », « FR XX XXXXXXXXX » | Placeholders → champs « À compléter ». |
| « Code APE 47.91A (vente à distance sur catalogue général) / 63.12Z (portails Internet) » | Codes inventés, jamais confirmés → champ `apeCode` null. |
| « Joignable du lundi au vendredi de 08h30 à 18h30 par courrier électronique à legal@42markets.com » | Horaires et adresse inventés ; aucun e-mail 42markets dans le code. |
| « direction@42markets.com », « la responsabilité éditoriale… assurée par la Direction générale » | Adresse inventée ; directeur de publication = nom à fournir (`publicationDirector`). |
| « Scaleway SAS … RCS Paris B 433 115 904 » (colonne alternative), « Localisation Datacenter : Paris DC5 » | Pas de Scaleway (consigne) ; pas de datacenter nommé. |
| « Couplées à l'infrastructure : **livraison du dernier kilomètre mutualisée**, module de paiement sécurisé, **algorithmes de substitution de produits** » | Pas de livraison (flag `homeDelivery: false`) ; aucun algorithme de substitution (grep : aucun code de substitution). Reformulé en « catalogue, réservation en retrait en boutique, paiement » ; PI sans « algorithmes de substitution ». |
| « acheminement… des épiceries de proximité, primeurs, boucheries… installés à Saint-Étienne et ses environs » | Le code est national (zones, géolocalisation, communes via geo.api.gouv.fr) — pas limité à Saint-Étienne. Reformulé en épiceries indépendantes partenaires. |
| Pied de page maquette : « Vente d'alcool interdite aux -18 ans (L.3342-1) », mangerbouger | Pied de page du site = composant existant, non modifié ; hors périmètre. |

### (4) « À compléter » (20 tags sur la page tant que la config est vide)
Dénomination, forme juridique, capital, siège, immatriculation (RCS/RNE), SIREN, SIRET, APE, TVA, téléphone, directeur de la publication, e-mails légal/DPO, DPO (nom + adresse postale), hébergeur (raison sociale, adresse, immatriculation, téléphone — la maquette citait « OVHcloud SAS, 2 rue Kellermann 59100 Roubaix, RCS Lille Métropole 424 761 419 00045, tél. 1007 » : non vérifié, pages OVH légales introuvables lors du fetch, donc laissé `null`).

### (5) À faire valider par un juriste
- Sections obligatoires LCEN complètes selon la forme juridique réelle (micro-entreprise : nom/prénom du dirigeant + adresse ; société : dénomination, capital, RCS) ; mention du directeur de la publication ; coordonnées de l'hébergeur.
- Formulation « opérateur de plateforme en ligne » et information sur le classement / la rémunération (L.111-7) : la commission sur paiement par carte est citée, mais l'effet éventuel de la rémunération sur le classement n'est pas décrit (aucun mécanisme de classement payant dans le code — à confirmer côté produit).
- Obligation de point de contact unique DSA (art. 12) — l'adresse est un champ de config ; sans adresse, la page renvoie au formulaire de contact.
- Crédit DB-IP (CC BY 4.0) : attribution exigée par la licence de la base IP utilisée (`scripts/update-geoip.sh`).

---

## 2. CGU / CGV acheteurs — `TermsOfSaleContent.tsx`

### (1) Intégré tel quel
- Titre, bouton d'impression, sommaire, tableau de synthèse « Situation d'achat / Règle / Fondement » (mise en page conservée ; lignes réécrites, voir ci-dessous), 8 articles + 2 (10 au total) avec badges de loi.
- Préambule : plateforme d'intermédiation, 42 Markets n'est pas le vendeur ; contrat de vente conclu entre l'acheteur et l'épicerie ; garanties légales de conformité (L.217-3 s.) et vices cachés (art. 1641 C. civ.) incombant au vendeur.
- Art. 2 : qualification DSA (UE 2022/2065) et L.111-7 ; règles sur les avis (conservées, car il existe de vrais avis : fonctionnalité reviews).
- Art. 6 rétractation : renvoi aux art. L.221-18 et L.221-28 (4° périssables) — juridiquement générique.
- Droit français applicable ; médiation de la consommation (L.612-1) via la config `mediator`.

### (2) Intégré reformulé
| Avant (maquette) | Après | Pourquoi / preuve |
|---|---|---|
| Synthèse : « Fonds **séquestrés** via Stripe Connect jusqu'à validation de la remise » (DSP2) | « Carte **autorisée** à la commande, **débitée au retrait** pour le montant réellement remis, directement sur le compte Stripe de l'épicerie » | `payment-gateway.ts:68,220` ; `docs/stripe-connect.md:5-8`. |
| Art. 4 « empreinte **+15 %**… pesée sur balance homologuée DGCCRF, ajustée au centime » | Carte autorisée pour le montant de la commande ; au retrait, **seuls les articles réellement remis sont débités, dans la limite du montant autorisé** | Aucun produit « au poids variable » ni marge +15 % dans le code (grep `1.15`, `pesée` : vide) ; la capture partielle existe (`payment-gateway.ts:256-259`, `amount_to_capture`). |
| Art. 5 « conservation… 0 à +4 °C », « détruites ou données » si non retiré | Retrait par **QR code + code à 6 chiffres** ; rappel envoyé environ 30 min avant la fin du créneau ; **commande annulée automatiquement 24 h après la fin du créneau**, produits remis en rayon, carte non débitée (autorisation levée) | `ORDER_EXPIRY_GRACE_HOURS = 24` (`packages/contracts/src/pickup.ts:18`), `PICKUP_REMINDER_LEAD_MINUTES`, texte FAQ `faq.mock.ts:99` ; `orders.service.ts:101`. |
| Art. 3 « Protocole de substitution… option Pas de substitution… » | « Produit indisponible : il est retiré de la commande, vous ne le payez pas et le montant est recalculé » (l'épicerie accepte ou refuse la commande dans le délai prévu, sinon annulation automatique) | Aucune fonctionnalité de substitution (grep vide) ; indisponibilité déclarée dans l'espace commerçant (même logique que `SellerTermsContent` 2.2). |
| Art. 1 « Toute validation définitive d'une commande implique l'adhésion pleine, expresse et sans réserve de l'Acheteur… » | « En créant votre compte (ou en continuant avec Google), vous déclarez avoir pris connaissance des présentes conditions et les accepter » (acceptation réelle) | Acceptation réelle uniquement à l'inscription : `signup.schema.ts:56`, `SignupForm.tsx:100-106`, `SocialLoginButtons.tsx:69-73`. Pas de case CGV au paiement. |
| Art. 7 « réclamation… dans les **12 heures** via Mon Compte > Réclamation avec photo et étiquette de traçabilité » | « Signalez-le à l'épicerie au retrait ; sinon formulaire de contact (motif problème) » | Aucune rubrique « Réclamation » (grep vide) ; contact : `contact.service.ts:15`. |
| Art. 8 médiateur « MCCA/FCA, 77 rue de Lourmel, 75015 Paris » + lien plateforme ODR | Médiateur lu dans `LEGAL_ENTITY.mediator` (« À compléter » tant que vide) ; **lien ODR supprimé** | La plateforme européenne de RLL a été fermée le 20 juillet 2025 (règlement (UE) 2024/3228). Aucun médiateur n'est désigné dans le code. |
| Point de contact DSA « conformite@42markets.fr (délai moyen < 2 h ouvrées) » | `LegalEmail value={emails.dsa}` ou formulaire de contact ; **sans délai chiffré** | Adresse inventée ; aucun SLA (voir §0). |
| Paiement carte : « Stripe Payments Europe, Ltd » | Conservé (Stripe Payments Europe Ltd, Irlande), page de paiement hébergée par Stripe, **30 min** pour payer, reçu PDF | Vrai pour l'entité Stripe de l'UE ; durée de page de paiement et reçu PDF vérifiés dans le flux de paiement. |
| Paiement « sur place » | Ajout : on peut régler **sur place** au retrait ou par **carte** ; carte uniquement si l'épicerie a activé Stripe et retrait ≤ 6 jours (autorisation carte limitée à 7 jours) | `payment-gateway.ts` (statut compte `ENABLED`, `docs/stripe-connect.md:5-8,70-82`). |

### (3) Retiré
| Citation | Raison / preuve |
|---|---|
| Synthèse « Pesée des tubercules et fruits — empreinte bancaire initiale (+15 %), ajustée au centime… Arrêté du 18 déc. 2014 » | Pas de vente au poids variable ni de marge d'autorisation dans le code. |
| « Fonds séquestrés », « Séquestre des fonds : les montants restent séquestrés jusqu'à la délivrance » | Faux (§0). |
| « Click et Collect non retiré — conservation au froid jusqu'à la fermeture du jour… détruite sans remboursement » | Faux : annulation à 24 h, pas de débit (carte) ; aucun « froid ». Un non-retrait n'entraîne aucun frais. |
| « température entre 0 °C et +4 °C, ou −18 °C pour les surgelés » | Aucun engagement de température n'existe ni n'est vérifiable par la plateforme. |
| « Aucun remboursement ne sera exigible sur les produits périssables non retirés » | Contredit par le comportement réel (aucun débit si non retiré, carte). |
| « J'atteste avoir pris connaissance des CGV/CGU Acheteurs et des conditions de pesée au kilo. **Confirmer mon accord** » | Aucune persistance (pas de champ d'acceptation horodaté sur `User`) ; acceptation réelle = case à l'inscription. Barre non reproduite (mentir sur un mécanisme inexistant). |
| « Télécharger en PDF » | Pas de génération PDF de CGU ; fusionné en un seul bouton « Imprimer / enregistrer en PDF » (impression navigateur). |
| « délai de prise en charge moyen inférieur à 2 heures ouvrées » | Aucun SLA. |
| « Pas de rétractation de 14 jours… produits secs… retour à ses frais au magasin vendeur » (formulé en promesse) | Reformulé en renvoi aux articles de loi (L.221-18, L.221-28) sans promesse de procédure de retour inexistante. |

### (4) « À compléter » (3 tags)
Médiateur de la consommation (nom, adresse, site), point de contact DSA (courriel) — tant que `emails.dsa` / `mediator.*` sont `null`.

### (5) À faire valider
- **Acceptation des CGU/CGV** : uniquement à l'inscription, non horodatée, pas de case au paiement ni pour les commandes « invité » s'il y en a ; risque d'opposabilité des CGV à la commande (L.221-14 : information avant commande, confirmation « commande avec obligation de paiement »).
- **Droit de rétractation en retrait en boutique** (contrat à distance) : exceptions L.221-28 pour denrées périssables ; formulaire type de rétractation non fourni dans le code.
- Mention du **prix** et de la **commission** (aucun chiffre : taux variable en base).
- Clause sur les **avis** (obligations d'information de l'art. L.111-7-2 / D.111-17) : règle de modération décrite d'après le code, à confirmer.
- Désignation du médiateur et adhésion effective (obligatoire : L.612-1) ; sans médiateur, la page affiche « À compléter » (non conforme tant que non renseigné).

---

## 3. Politique de confidentialité & cookies — `PrivacyPolicyContent.tsx`

### (1) Intégré tel quel
- Badges « Règlement UE 2016/679 (RGPD) » et révision, sommaire, 8 sections (responsable de traitement, données, finalités/bases légales art. 6.1.a/b/c/f, paiement, destinataires, conservation, droits, cookies).
- Principe de minimisation (art. 5.1.c), mot de passe haché **Argon2id** (`apps/api/src/auth/password.service.ts:2,7` : vrai), pas de vente de données, droits 15 à 22 RGPD, réclamation CNIL, encadré « Notre engagement » (sans profiling publicitaire ni traceur de réseaux sociaux : vrai, aucun traceur tiers dans le code).

### (2) Intégré reformulé
| Avant | Après | Pourquoi / preuve |
|---|---|---|
| Responsable : « 42 Markets SAS, RCS Saint-Étienne, SIREN 924 812 402, quartier Manufacture » ; DPO « Cabinet de Conformité & DPO », dpo@42markets.com | Bloc identité alimenté par `LEGAL_ENTITY` (« À compléter » si null) | SIREN et adresses inventés (retirés). |
| « Données : nom, prénom, e-mail, mobile, mot de passe » ; « Commandes et facturation… suivi **logistique** » | Liste fondée sur le code : compte (prénom, nom, e-mail, téléphone demandé à l'inscription), commandes (articles, créneau, statut, QR/code de retrait, avis), localisation (code postal / commune / géolocalisation navigateur / **IP** par base locale DB-IP), notifications (web push), newsletter/liste d'attente (double confirmation), messages du formulaire de contact, demande d'ouverture de boutique (SIRET, Kbis, coordonnées) | Schéma Prisma, `ip-location.service.ts`, `geocoding.service.ts` (BAN `data.geopf.fr`), `geo.api.gouv.fr`, SIRET via `recherche-entreprises.api.gouv.fr`. |
| « Géolocalisation éphémère… étals situés à moins de **25 km** » | Rayon réglable, **défaut 5 km** | `packages/contracts/src/geo.ts:4` (`DEFAULT_SEARCH_RADIUS_KM = 5`) ; préférence stockée dans le navigateur (`42markets-user-location`). |
| « Seuls un jeton chiffré et les **quatre derniers chiffres** de la carte sont conservés » | « Nous ne recevons ni ne conservons numéro, date d'expiration, cryptogramme ; seules les références de transaction (Stripe) sont conservées » | Aucun champ `last4`/marque de carte dans le schéma ni l'API (grep vide). |
| « Paiement : prestataire délégué, via Stripe Connect » | Paiement **direct** sur le compte Stripe de l'épicerie (vendeur) ; Stripe traite les données de paiement pour son propre compte | `docs/stripe-connect.md:5-8`. |
| « Destinataires : hébergeurs… **OVHcloud, Gravelines** » | « hébergement sur VPS en France (OVHcloud) », datacenter non nommé ; Stripe, Google (connexion et cartes), prestataire d'e-mails | Consigne (pas de datacenter) ; Google OAuth `openid email profile`. |
| Durées : comptes inactifs 3 ans ; factures 10 ans (L123-22) ; journaux 12 mois ; cookies 6 mois | Seules durées **codées** : session 30 j (`auth.service.ts:13`, `REFRESH_TOKEN_TTL_DAYS`), accès ≈ 15 min, liens de vérification / réinitialisation 1 h, inscription newsletter/liste d'attente non confirmée purgée après 30 j (lien valable 7 j), sauvegardes 14 j par défaut. Autres : **« À définir »** | Aucune purge de comptes inactifs, aucune rétention journaux codée. Voir (4). |
| « Droit à la portabilité : JSON ou CSV standardisé » | **JSON** seulement, via la page Sécurité du compte (« Télécharger mes données ») ; suppression = **anonymisation** du compte (les commandes restent, anonymisées) | `apps/api/src/account/account.controller.ts:85` (`GET export`), `account-deletion.service.ts:12,18,94`. |
| « Réponse garantie sous 30 jours calendaires ouvrés » | « dans un délai d'un mois » (art. 12 RGPD) | « jours ouvrés » contradictoire et plus favorable que le texte légal sans preuve. |
| « Cookies strictement nécessaires : panier, session (`42m_session`), **choix de confidentialité (`42m_consent`)** » | Tableaux réels : cookies `42m_session` (30 j), `42m_rt` (30 j), `42m_at` (~15 min), `42m_oauth` (10 min, connexion Google), `42m_active_shop` (1 an, espace commerçant) ; stockage local : `42markets-user-location`, `42markets-cart-lines`, `42markets-cart-count`, `42markets-cart-owner`, `42markets-location-ip-tried`, `42markets-onboarding`, `mk-home-intro-dismissed`, `42m.merchant.orderChime` | Constantes : `session.ts:6`, `google-oauth-state.ts:11`, `merchant-space/server.ts:13`, `backend-tokens.ts`. |

### (3) Retiré
| Citation | Raison / preuve |
|---|---|
| « Mesure d'audience respectueuse (**Matomo**) — exemption CNIL » | Aucun outil de mesure d'audience dans le code (grep `matomo|gtag|plausible|posthog` : seulement des fichiers mocks sans appel réel). |
| « mémorisation de vos choix de confidentialité (`42m_consent`) » | Ce cookie n'existe pas (grep vide), pas de bandeau ni de gestionnaire de consentement. |
| Bouton « Personnaliser mes préférences cookies » | Aucune interface de préférences ; remplacé par l'indication honnête qu'il n'y a pas de bandeau car seuls des traceurs strictement nécessaires sont posés. |
| « Préférences locales optionnelles (marchés favoris) soumises à consentement » | Les favoris sont en base pour un utilisateur connecté, pas un cookie optionnel. |
| « Hébergement 100 % Union Européenne » (badge) | Remplacé par « Hébergement en France » (VPS OVH) ; services tiers listés. |
| « Cabinet de Conformité & DPO — Saint-Étienne (42000) » | Aucun DPO connu → `LegalFields`. |
| « Comptes inactifs : suppression après 3 ans ; journaux 12 mois ; cookies 6 mois » | Aucune règle codée → « À définir ». |
| « Vos données… géolocalisation ponctuelle **soumise à consentement exprès (6.1.a)** pour la carte des marchés » | La géolocalisation passe par la permission du navigateur ; la base légale « consentement » est conservée pour la géolocalisation navigateur uniquement ; la détection par IP (base locale) est déclarée séparément. |

### (4) « À compléter / À définir » (13 tags)
Identité du responsable (dénomination, forme, siège, immatriculation) ; DPO / contact RGPD (courriel + adresse) ; prestataire d'envoi d'e-mails (`emailProvider`, non nommé dans le dépôt : `.env.prod.example` ne cite Brevo / Resend / Scaleway TEM qu'à titre d'exemple) ; durées « À définir » : comptes inactifs, commandes anonymisées / conservation comptable, trace de désinscription, messages de contact et recommandations, journaux techniques.

### (5) À faire valider
- **Carte Google Maps intégrée sans consentement** (iframe sur la page de suivi de commande — `TrackingStoreSection` — et profil boutique de l'espace commerçant, pas sur la page boutique publique) : dépôt de traceurs Google possible, point CNIL sensible ; la page le mentionne, mais un recueil du consentement ou une alternative (carte statique / OSM) est à arbitrer.
- **Transferts hors UE** (Stripe, Google) : formulation et garanties (clauses types / DPF).
- **Bases légales** et finalités réelles (prospection newsletter double opt-in ; IP géolocalisée sans stockage ?).
- **Durées de conservation** : à fixer (compte inactif, 10 ans comptables L123-22, journaux ≤ 12 mois recommandé).
- Nécessité effective d'un DPO (non obligatoire a priori) ; sinon libellé « contact protection des données ».
- Absence de bandeau cookies : conforme uniquement si aucun traceur non essentiel (Google Maps iframe à vérifier).

---

## 4. Informations alimentaires, allergènes & traçabilité — `FoodInformationContent.tsx`

### (1) Intégré tel quel
- Liste des **14 allergènes à déclaration obligatoire** (annexe II du règlement INCO 1169/2011), présentée comme référence générale ; sections numérotées 01 à 04 (INCO, traçabilité, conservation & retrait, allégations Bio/Halal/origine avec badge L.121-1 C. conso), encadrés.
- Traçabilité générale (règlement (CE) 178/2002), distinction **DLC / DDM**, mention des alertes sanitaires (RappelConso), allégations Bio/Halal/origine encadrées par la réglementation, textes de référence (CE 178/2002, CE 852/2004, UE 1169/2011, C. conso L.412-1 s.), coopération avec les services de contrôle (DDPP, sans citer « de la Loire »).

### (2) Intégré reformulé
| Avant | Après | Pourquoi / preuve |
|---|---|---|
| « Toute présence… est indiquée **en gras sur la fiche produit** » ; exemples précis (Guedj, Koba, Ndjanga, mafé…) | Les 14 allergènes avec exemples **génériques** ; encadré : « la fiche produit peut afficher *Informations non communiquées, contactez l'épicerie* » ; l'épicerie reste responsable | Pas de champ allergène structuré : `product-detail.repository.ts:59` (`allergens: {}`), `ProductInfoAccordions.tsx:11` (« Informations non communiquées, contactez l'épicerie. »), pas de filtre allergène (`StoreFilterRail.tsx:67-70`). |
| Traçabilité : « Chaque référence est rattachée à son certificat phytosanitaire, lot d'importation et bordereau douanier » | « Les épiceries sont responsables de la traçabilité de leurs produits ; 42 Markets n'héberge pas ces documents » ; origine = champ facultatif `origin` | Aucun champ lot/certificat dans le schéma. |
| « Blocage d'inventaire automatisé 48 h avant échéance (DLC) » | « Dates courtes signalées (anti-gaspi) » — la date de péremption sert à signaler « date courte » (3 jours) | `expiresAt` ne bloque rien ; seul usage : badges « date courte » / anti-gaspi. Aucun blocage 48 h (grep vide). |
| « Responsabilité partagée du retrait Click & Collect… retrait dans l'heure ou sac isotherme » | « Retrait pendant le créneau choisi ; conservation sous la responsabilité de l'épicerie jusqu'au retrait ; au-delà de 24 h après le créneau : annulation » | Aucune obligation d'1 h dans le code ; `ORDER_EXPIRY_GRACE_HOURS = 24` (`pickup.ts:18`). |
| « Aucune allégation admise sans justificatif vérifié » ; « Halal : Grande Mosquée de Paris, Lyon… » ; « Bio : logo Eurofeuille + numéro Ecocert/Certipaq » ; « locaux : producteur, commune, **moins de 80 km** » | « Les allégations (Bio, Halal, origine, etc.) sont de la **responsabilité de l'épicerie** ; **42 Markets ne vérifie aucun justificatif** » | Aucun contrôle de certification dans le code ; pas de champ Bio/Halal structuré (`StoreFilterRail.tsx:67-70`). |

### (3) Retiré
| Citation | Raison / preuve |
|---|---|
| « Chaque référence… certificat phytosanitaire d'origine, lot d'importation et bordereau douanier » | Aucune donnée de ce type en base. |
| « Fret aérien… validation sanitaire dès l'arrivée aux aéroports de Roissy et de Lyon Saint-Exupéry » | Aucune logistique d'import gérée par la plateforme. |
| « 42 Markets proscrit toute mise en vente de produits à DLC échue. Le système applique un blocage d'inventaire automatisé 48 heures avant échéance » | Aucun blocage automatique (voir plus haut). |
| « **Protocole d'alerte et de rappel en moins de 2 heures** : suspension en temps réel + avertissement individuel de tous les acheteurs concernés par messagerie prioritaire » | Aucun mécanisme de rappel produit/notification ciblée ni SLA dans le code. |
| « Paliers de conservation : 0 à +4 °C, +8 à +12 °C (tubercules), ≤ −18 °C, casiers frigorifiques ventilés et monitorés en continu » | Aucune donnée de température ; 42 Markets ne gère aucun matériel. |
| « Le client s'engage à effectuer le retrait dans l'heure suivant la notification de préparation ou à se munir d'un sac isotherme » | Aucune obligation de ce type ; pas de notification « préparée → 1 h ». |
| « Charte : l'artisan a l'obligation légale d'apposer étiquette : lot, DLC/DDM, contamination croisée… » | Reformulé en rappel d'obligation légale **de l'épicerie** (INCO), sans promesse de contrôle par la plateforme. |
| « Halal : Grande Mosquée de Paris / Lyon » ; « Ecocert, Certipaq » ; « massif du Pilat, bassin stéphanois, < 80 km » | Spécificités locales/organismes non liés au code (la plateforme n'est pas limitée à la Loire). |
| « Toute présence intentionnelle ou fortuite (traces accidentelles) est indiquée **en gras** sur la fiche produit et le packaging » | Aucun affichage en gras ni champ « traces » sur les fiches produit (cf. `ProductInfoAccordions.tsx:11`). Le seuil légal de 10 mg/kg pour les sulfites (règle générale de l'annexe II INCO) est conservé dans la liste générique des 14 allergènes. |

### (4) « À compléter » (0)
Aucun champ d'identité sur cette page (renvoi à la page Mentions légales).

### (5) À faire valider
- Rappel que **l'information allergènes incombe à l'épicerie** et que 42 Markets n'en garantit pas l'exhaustivité (INCO art. 8 : responsabilité de l'exploitant ; vente à distance : art. 14 INCO — information avant l'achat, y compris pour la vente à distance ; la plateforme n'a pas de champ structuré : **risque de non-conformité côté épiceries**, à traiter produit).
- Formulation de la responsabilité de la plateforme en tant qu'hébergeur (DSA art. 6) et du signalement de produit non conforme.
- Absence d'allergènes structurés : décision produit (ajouter un champ + affichage obligatoire).

---

## 5. Conditions générales vendeurs — `SellerTermsContent.tsx` (maquette `Main.svg`)

Texte de la maquette extrait (`scratchpad/legal/fig-vendeurs.txt`) : identique à la copie littérale précédemment en dépôt. Titre maquette : « Conditions Générales Vendeurs et charte partenaires ». La page actuelle compte un préambule et 6 articles : 1 Admissibilité & dossier, 2 Engagements de l'épicerie, 3 Paiements & commission, 4 Commandes & retraits, 5 Conformité sanitaire (DLC, INCO), 6 Résiliation, suspension & litiges.

### (1) Intégré tel quel (ou presque)
- Mise en page (en-tête, sommaire, articles, badges), préambule « relation équilibrée / engagements réciproques », bouton imprimer (maquette « Télécharger le PDF » → « Imprimer / enregistrer en PDF », pas de génération PDF dans le code).
- Art. 1 : SIRET + Kbis ou justificatif d'immatriculation ; DDPP et RC pro **à la charge de l'épicerie** (principe conservé, exigence de pièces retirée).
- 2.1 exactitude du catalogue, des stocks et des prix ; disponibilité d'un produit affiché.
- Art. 5 (ex-6) : interdiction de remettre une denrée à DLC dépassée (Règlement CE 178/2002), suspension possible pour manquement grave ; étiquetage INCO et 14 allergènes (règlement UE 1169/2011).
- Art. 6 (ex-7) : préavis de **30 jours calendaires** (Règlement P2B 2019/1150), motifs de suspension (`admin.service.ts:187-217`, boutique hors ligne `SUSPENDED`, motif envoyé par e-mail), droit applicable.

### (2) Intégré reformulé
| Avant (maquette) | Après | Preuve |
|---|---|---|
| Préambule : « référencement **géolocalisé ciblé sur le bassin stéphanois**, **paiement intégralement sécurisé sans risque d'impayé client**, assistance humaine locale dédiée » | « référencement local (annuaire, catalogue, recherche par proximité), espace commerçant, retrait sécurisé par QR code ou code à 6 chiffres et, si vous l'activez, paiement par carte » ; « Il n'y a pas de livraison » | Code national (zones, géolocalisation) ; aucune garantie contre l'impayé (Stripe : litiges à la charge de l'épicerie, `docs/stripe-connect.md:5-8`). |
| 1.1 « Kbis ou attestation INPI datant de **moins de 3 mois**, activité principale de commerce alimentaire de détail » | « SIRET (contrôlé auprès du registre national des entreprises) et extrait Kbis ou justificatif d'immatriculation déposé en ligne ; l'équipe peut refuser un dossier » | `MerchantApplicationForm.tsx` (SIRET, Kbis), `recherche-entreprises.api.gouv.fr` ; aucune règle des 3 mois ni de code d'activité vérifiée. |
| 1.2 « Récépissé officiel DDPP (Cerfa 13984) » exigé ; 1.3 « police RC pro » exigée | Principes conservés comme **responsabilité de l'épicerie** (« vous restez responsable de détenir… »), sans dépôt de pièce | Seul le Kbis est collecté par le formulaire. |
| 1.4 « RIB… validé selon la réglementation antiblanchiment (procédure Stripe Connect / ACPR) » | Art. 1.3 : paiement par carte **facultatif** ; le propriétaire ouvre le compte Stripe depuis l'espace commerçant, identité et IBAN saisis **directement chez Stripe** ; sans compte Stripe actif → paiement sur place seulement | `docs/stripe-connect.md:5-8,70-82` (carte proposée seulement si compte `ENABLED`). |
| 2.2 « Principe de substitution sans surcoût » (proposer un produit équivalent via l'interface) | 2.2 « Indisponibilité d'un produit » : l'épicerie le déclare indisponible ; il est **retiré de la commande, le client ne le paie pas**, montant recalculé ; si plus rien n'est disponible, refus de la commande | Aucune fonction de substitution (grep vide). |
| 3.1/3.2 « Starter 0 € + commission **12 % TTC** (frais Stripe inclus) / Pro Artisan **29 € HT/mois + 8 %** » ; 3.3 exemple 50 € → 44 € | Art. 3 : 3.1 paiement sur place (aucune commission « à la date de ces conditions ») ; 3.2 carte sur le compte Stripe de l'épicerie (vendeur, nom sur le relevé, contestations gérées par l'épicerie) ; 3.3 commission sur les commandes payées par carte, **au taux affiché dans l'espace commerçant, figé par commande**, **sans chiffre** ; 3.4 versements Stripe selon le calendrier du compte | §0 : `orders.service.ts:144`, `schema.prisma:1228`, `platform-rules.ts:14`, `payment-gateway.ts:83-86,256-259`, `MerchantPayoutsView.tsx:185`. |
| 5.1 « notification sonore et visuelle » ; « emballage achevé **15 min** avant le créneau, conditionnement au nom du client » | 4.1 : commande signalée (notification, e-mail, notification navigateur si activée) ; acceptation/refus **dans le délai fixé par la plateforme** (rappel avant échéance), sans réponse la commande est annulée ; 4.2 préparation avec la liste « À emballer », photo du colis facultative, « prête » → le client est prévenu | Délai d'acceptation paramétrable par l'admin (`platform-rules.ts`, défaut 15 min) ; la « photo du colis » est facultative (flux commerçant) ; aucune règle des 15 min avant le créneau. |
| 5.2 « QR ou code d'authentification **à 4 chiffres**… clôture irrévocablement la commande et déclenche le paiement **sans contestation possible** » | 4.3 QR code ou code **à 6 chiffres** ; la validation clôture la commande et, pour la carte, **déclenche le débit des articles remis** ; codes refusés journalisés | `orders.service.ts:101`, `merchant.ts:414,438` ; « sans contestation possible » retiré (litiges Stripe possibles). |
| (absent) | 4.4 commande non retirée : annulée automatiquement **24 h après la fin du créneau**, unités remises en stock, client non débité | `packages/contracts/src/pickup.ts:18`. |
| 6.1 « …remboursement immédiat de l'acheteur **aux frais exclusifs de l'épicier** » | Suspension possible pour manquement grave ; pas de clause de remboursement aux frais de l'épicier | Aucun mécanisme de remboursement forcé dans le code. |
| 7.2 suspension « sans préavis… liquidation judiciaire » | 6.2 suspension : boutique hors ligne, compte du propriétaire conservé, motif communiqué | `admin.service.ts:187,217`. |
| 7.3 « entretien contradictoire préalable sous **7 jours ouvrés** avec la direction ; compétence exclusive des tribunaux du ressort de la **Cour d'Appel de Saint-Étienne** » ; « Référent : Saint-Étienne (42000) » | 6.3 « tribunaux compétents du ressort du **siège social** » (valeur via config, « À compléter ») | Siège inconnu ; aucun délai de 7 jours ouvrés dans le code. |
| « En validant l'inscription… accepté sans réserve… **Signer électroniquement l'avenant** » | Note : les conditions « s'appliquent à toute épicerie dont la boutique est ouverte » | Aucune case d'acceptation dans `MerchantApplicationForm` ; aucune signature électronique (grep vide). |

### (3) Retiré
| Citation maquette | Raison / preuve |
|---|---|
| « 3.1 **Formule Starter** : abonnement 0,00 €/mois, commission unique de **12 % TTC**… frais Stripe inclus » ; « 3.2 **Formule Pro Artisan** (dès 80 commandes) : **29,00 € HT/mois**, commission **8 % TTC** » ; « 3.3 illustration 50 € → **44,00 €** » | Aucun palier ni abonnement (§0). Les frais Stripe ne sont pas inclus : ils sont payés par l'épicier (`docs/stripe-connect.md:5`). |
| « 4.1 **Reversement hebdomadaire** automatisé chaque lundi (**cycle J+7**) » | Aucun virement géré par 42 Markets (§0). |
| « 4.2 **Séquestre et cantonnement des fonds** sous séquestre **agréé par l'ACPR** » | Faux (§0) ; 42 Markets ne détient jamais les fonds (la phrase « ne détient à aucun moment les fonds » est vraie, mais le reste de la clause est faux). |
| « 4.3 Facturation électronique **Factur-X** (réforme 2026-2027), récapitulatif mensuel » | Aucune génération Factur-X ni récapitulatif mensuel (grep vide). |
| « Code d'authentification **à 4 chiffres** » | 6 chiffres (§0). |
| « Emballage achevé au minimum **15 minutes** avant le créneau » | Obligation inexistante ; le 15 min du code est le délai d'acceptation par défaut. |
| « 2.3 **Parité tarifaire stricte** : prix identique au prix en rayon… surfacturation prohibée » | Aucune règle ni contrôle codé ; contredit la FAQ commerçants (« totale maîtrise de vos prix », `merchant-onboarding.constants.ts:114`). |
| « 6.3 Panier Malin avec **rabais minimal de 30 %** » | Pas de « Panier Malin » ni de minimum de 30 % dans le code (grep vide) ; l'anti-gaspi existe (3 jours, `catalog.ts:21`) sans seuil de remise imposé. |
| « paiement intégralement sécurisé **sans risque d'impayé client** » | Promesse non tenue par le code (paiement sur place possible ; contestations Stripe à la charge de l'épicerie). |
| « Support : **04 77 00 42 42** », « Référent : Saint-Étienne (42000) », « assistance humaine locale dédiée » | Numéro et référent inventés. |
| « Kbis **de moins de 3 mois** », « Cerfa n° 13984 », « activité principale de commerce alimentaire » comme pièces exigées | Non contrôlé par la plateforme (seul le Kbis est déposé, validé manuellement). |
| « Tout manquement avéré… entraîne le **remboursement immédiat de l'acheteur aux frais exclusifs de l'épicier** » | Aucun mécanisme. |
| « Entretien contradictoire sous 7 jours ouvrés avec la direction » | Engagement de délai inexistant. |

### (4) « À compléter » (1 tag)
Siège social de la société (clause de juridiction, via `company.registeredOffice`) — et, selon la page, identité de l'éditeur tant que `company.name` est `null`.

### (5) À faire valider
- **Opposabilité** : aucune acceptation horodatée par le commerçant (pas de case, pas de signature) ; à créer ou à documenter par contrat / à l'ouverture.
- **Règlement P2B (UE) 2019/1150** : préavis de 30 jours, motivation des suspensions (e-mail du motif), classement, traitement différencié, système interne de traitement des plaintes (non codé), modification des conditions avec préavis.
- **Commission** : « aucune commission sur les commandes sur place à la date de ces conditions » — engagement commercial à confirmer ; taux variable (0 à 20 % admin) → information claire et préavis de changement.
- Rôle de 42 Markets vis-à-vis du paiement (paiement direct sur le compte de l'épicier, commission prélevée via Stripe) : à faire confirmer (DSP2, agent de paiement).
- Compétence juridictionnelle selon le siège ; responsabilité de l'épicerie sur DDPP, RC pro, étiquetage, allergènes.

---

## 6. Médiation & rétractation — `MediationContent.tsx` (maquette `Main (1).svg`)

La maquette est en tracés (texte non extractible) : relue visuellement (`scratchpad/legal/mock/med-c0..c3.png`).

### (1) Intégré tel quel
- Mise en page (étapes numérotées, FAQ accordéon, bloc rétractation, formulaire type), rappel du **droit de rétractation de 14 jours** (L.221-18) et de l'**exception denrées périssables** (L.221-28 4°) ; rappel que le consommateur peut recourir gratuitement à un médiateur après démarche préalable écrite (L.612-1 et R.612-1) ; garanties légales (conformité, vices cachés).

### (2) Intégré reformulé
| Avant | Après | Preuve |
|---|---|---|
| Interlocuteur « support@42markets.com, 1 Place Jean Jaurès » | Identité + adresse via `LEGAL_ENTITY` (« À compléter ») ; **formulaire de contact** du site en alternative | Aucune adresse 42markets dans le code. |
| Médiateur « CNPM Médiation Consommation / FEVAD, 27 avenue de la Libération » (≠ CGU qui citent MCCA/FCA) | Médiateur lu dans `LEGAL_ENTITY.mediator` (nom, adresse, site) ; « À compléter » | Deux maquettes contradictoires ; aucune adhésion dans le code. |
| Étape « signaler sous 2 h avec photo via Mon Cabas > Signaler un incident » | « Signalez-le immédiatement à l'épicerie au comptoir ; sinon contactez-nous via le formulaire (motif *Signaler un problème*) » | §0. |
| Formulaire type de rétractation « à : 42 Markets SAS — Service Rétractations Client » | Formulaire adressé **à l'épicerie vendeuse** (nom de la boutique, adresse) | Le vendeur est l'épicerie (`docs/stripe-connect.md:5-8`). |
| FAQ « Quel délai pour un produit non retiré ? Détruit sous 4 h » | « Commande non retirée : annulée automatiquement 24 h après la fin du créneau ; rien n'est débité (carte) » | `pickup.ts:18`, `faq.mock.ts:99`. |
| Bandeau « Paiement par carte **maîtrisé / séquestre** » | « Paiement par carte autorisé puis débité au retrait » | §0. |

### (3) Retiré
| Citation | Raison / preuve |
|---|---|
| « Réponse sous **moins de 48 heures ouvrées** » | Aucun SLA (§0). |
| « **Séquestre bancaire garanti** » | Faux (§0). |
| « Bouton **Signaler un incident** (Mon Cabas) », « signalement sous 2 heures avec photo », « **destruction sous 4 h** », « rapport sous **5 jours ouvrés** » | Aucun de ces mécanismes dans le code. |
| « Contact direct **Direction Juridique** » | Aucune adresse ni service identifiable. |
| « **Médiateur CNPM / FEVAD** (27 avenue de la Libération) », mention de la **CECMC** | Désignation et adhésion inexistantes ; la maquette contredit la CGU (MCCA/FCA). |
| « Plateforme **européenne de règlement des litiges (ODR)** » avec lien | Plateforme fermée le 20 juillet 2025 (règlement (UE) 2024/3228). |
| « 1 Place Jean Jaurès », « support@42markets.com » | Adresses inventées. |
| « rétractation sur **simple e-mail à 42 Markets** » | La vente est conclue avec l'épicerie, pas avec 42 Markets. |

### (4) « À compléter » (5 tags)
Médiateur (nom, adresse, site), identité / adresse de la société, courriel de contact (tant que non renseignés).

### (5) À faire valider
- **Désignation d'un médiateur de la consommation** (obligation L.612-1) : choisir et adhérer ; 42 Markets ou chaque épicerie ? Les épiceries (vendeurs) sont tenues individuellement ; 42 Markets en tant que plateforme peut avoir ses propres obligations (L.111-7).
- Droit de rétractation pour retrait en boutique : tout contrat à distance → information et formulaire (annexe R.221-1) ; exceptions selon les produits.
- Cohérence du texte avec les CGU (mêmes références et médiateur).

---

## 7. Éléments hors périmètre à corriger (non modifiés, signalés)

- `apps/web/app/main/commercants/ouvrir-une-boutique/page.tsx:8` (méta description) : « 0 € d'installation, **reversé à J+7**, support humain. Mise en ligne en **moins de 48 h** » — faux (aucun J+7, aucun SLA).
- `apps/web/src/features/merchant/merchant-onboarding.constants.ts:98` : « Aucun paiement ne transite par 42 Markets aujourd'hui » : exact pour le flux d'argent mais incohérent avec le paiement carte désormais disponible et la commission ; à reformuler.
- `apps/web/src/features/merchant/merchant-onboarding.constants.ts:114` : « totale maîtrise de vos prix » (contredisait la parité de prix de la maquette vendeurs, retirée).
- `docs/stripe-connect.md:7` : « commission 42 Markets de **1 %** (constante `PLATFORM_COMMISSION_PERCENT`) » : obsolète (taux éditable via `platform_settings`, défaut 1 %) ; la constante n'existe plus dans `packages/contracts/src/payments.ts` (grep : seule mention dans la doc). Idem `.env.example` (variable de commission).
- Pied de page du site : adresse `42 Cours Fauriel, 42100 Saint-Étienne` (`Footer.constants.ts:39`) à rapprocher du siège réel ; mention alcool / mangerbouger des maquettes non reprise (composant existant, non modifié).

---

## 8. Configuration d'identité — `apps/web/src/config/legal-entity.ts`

Tests : `apps/web/src/config/legal-entity.test.ts` (4 tests : liste des champs manquants, aucune valeur inventée, domaine, valeurs vides).

**25 champs à `null` à fournir** (`listMissingLegalFields()`) :
`company.name`, `company.legalForm`, `company.shareCapital`, `company.registeredOffice`, `company.registration`, `company.siren`, `company.siret`, `company.apeCode`, `company.vatNumber`, `company.phone`, `publicationDirector`, `emails.contact`, `emails.legal`, `emails.dpo`, `emails.dsa`, `dpo.name`, `dpo.postalAddress`, `host.companyName`, `host.address`, `host.registration`, `host.phone`, `mediator.name`, `mediator.address`, `mediator.website`, `emailProvider`.

Valeurs renseignées (vérifiées dans le code) : site `42 Markets`, domaine `42markets.fr` (`.env.prod.example` `DOMAIN`), hébergeur `OVHcloud` (VPS prod), version `1.0` et révision `25 décembre 2026` (`LEGAL_DOCUMENTS`, **choix de ma part**, à ajuster).

**« À définir » (durées de conservation, page confidentialité)** : comptes inactifs ; commandes anonymisées / données comptables ; trace de désinscription newsletter ; messages de contact et recommandations ; journaux techniques.

---

## 9. Vérifications

- `npx tsc --noEmit -p .` (apps/web, en ignorant `.next/`) : **0 erreur**.
- `npx eslint src/config src/features/legal app/main/mentions-legales app/main/informations-alimentaires src/lib/routing/routes.ts` : **propre**.
- `npx vitest run --project unit` : **87 fichiers / 736 tests OK** (dont `legal-entity.test.ts`).
- Playwright (dev server de l'utilisateur sur `[::1]:3000`, via `--host-resolver-rules`) : les 6 pages répondent **200**, **aucun débordement horizontal** à 1440 et 390 px, seule alerte console = avertissement préexistant de ratio d'image du logo du footer. `/main/gestion-des-cookies` redirige vers `/main/politique-de-confidentialite#cookies`.
- Compte de tags « À compléter » : mentions légales 20, CGV 3, confidentialité 13, alimentaire 0, médiation 5, vendeurs 1.
- Scripts temporaires (`tmp-legal-shots.mjs`, `tmp-render-mock*.mjs`) supprimés d'`apps/web`.

### Captures (dossier `/private/tmp/claude-502/-Users-alpha-42markets/3385719b-2b67-4a76-886b-5b38fa183aee/scratchpad/legal/`)
`shot-mentions-1440.png` / `-390.png`, `shot-cgv-1440.png` / `-390.png`, `shot-confidentialite-1440.png` / `-390.png`, `shot-alimentaire-1440.png` / `-390.png`, `shot-mediation-1440.png` / `-390.png`, `shot-vendeurs-1440.png` / `-390.png`. Maquettes rendues : sous-dossier `mock/`.

---

## 10. Points transverses pour un juriste (synthèse)

1. Acceptation des CGU : seulement à l'inscription (case + Google), non horodatée, rien au paiement ni à la demande d'ouverture de boutique.
2. Désignation et adhésion à un **médiateur de la consommation** (champ à compléter ; deux médiateurs différents dans les maquettes).
3. Rétractation en retrait boutique (contrat à distance) : formulaire type, exceptions périssables.
4. **Iframe Google Maps** sans consentement (suivi de commande, profil boutique commerçant) ; absence de bandeau cookies.
5. Transferts hors UE (Stripe, Google) et **durées de conservation à définir**.
6. Information allergènes (INCO art. 14 en vente à distance) : aucun champ structuré, responsabilité renvoyée à l'épicerie.
7. L.111-7 (classement, rémunération) et DSA (point de contact, procédure de signalement) ; P2B (préavis 30 jours, plaintes).
8. Existence d'un DPO ; mentions LCEN selon la forme juridique ; clause attributive de compétence.
9. « Aucune commission sur les commandes sur place à la date de ces conditions » : engagement commercial à confirmer.
10. Date et version « 1.0 / 25 décembre 2026 » : valeurs choisies ici, à ajuster à la date réelle de publication.


---

# Rapport — pages d'information 42 Markets (FAQ, À propos, Comment ça marche)

Branche `feat/home-redesign`, rien de commité. Maquettes : `/Users/alpha/Documents/figma/`. Chemins relatifs à `/Users/alpha/42markets`.

## 0. Identification des 5 maquettes

| Maquette | Contenu | Page | Traitement |
|---|---|---|---|
| `faq.svg` | FAQ + « 100% Click & Collect en Épicerie » | `/main/faq` | **Intégrée** |
| `A propos.svg` | Histoire, manifeste Sam & Amadou | `/main/a-propos` | **Intégrée** |
| `Comment ça marche.svg` | Parcours en 4 étapes, 3 engagements | `/main/comment-ca-marche` | **Intégrée** |
| `Main.svg` (97 balises `<text>`) | « Conditions Générales Vendeurs et charte partenaires » | `/main/commercants/conditions-vendeurs` | **Page légale, non touchée** (autre agent). Écarts signalés en §4 |
| `Main (1).svg` (0 balise `<text>`, texte vectorisé, lu par rendu visuel) | « Médiation de la Consommation & Droit de Rétractation » | `/main/mediation-et-retractation` | **Page légale, non touchée** (autre agent). Écarts signalés en §5 |

Rendus des maquettes : `maq/*.png`. Captures avant : `before-*`. Captures après : `after-{faq,apropos,comment}-{1440,390}.png`.

## 1. Vérité établie à partir du code (source des corrections)

| Règle | Preuve |
|---|---|
| Retrait en épicerie uniquement, pas de livraison | `apps/web/src/config/feature-flags.ts:7` (`homeDelivery: false`) ; aucun code de livraison |
| Précommandes groupées désactivées | `feature-flags.ts:9` (`precommandesEnabled: false`) — non mentionnées dans les pages |
| Paiement sur place « Espèces ou CB » | `apps/web/src/domain/checkout.ts:24-30` ; `apps/api/src/orders/orders.service.ts:133` (`ONSITE`) |
| Paiement carte Stripe Connect : autorisée à la commande, débitée au retrait pour les articles remis, seulement si Stripe est configuré | `orders.service.ts:59-62` ; `apps/api/src/payments/payments.service.ts:195-218` ; `checkout.ts:17-23` |
| Délais = règles plateforme (aujourd'hui express 15 min, créneau dès 20 min, acceptation 15 min, via `GET /api/v1/platform/rules`) | `packages/contracts/src/platform-rules.ts:12-21,66-74` ; `apps/web/src/hooks/usePickupTime.ts` ; `apps/web/src/domain/pickup-promise.ts` |
| Annulation tant que l'épicerie n'a **pas accepté** la commande (pas « pas commencé la préparation ») | `apps/api/src/orders/order-events.ts:29-31` ; `order-lifecycle.ts:39-52` ; `apps/web/src/features/order-tracking/CancelOrderCard.tsx:41` |
| Commande non acceptée dans le délai : annulée automatiquement, rien débité | `order-lifecycle.ts:118-150` ; `apps/api/src/orders/order-acceptance.ts:42-46` |
| Articles manquants non facturés ; aucune substitution automatique | `apps/api/src/merchant/merchant-orders.service.ts:451-482` ; `apps/api/src/notifications/order-notifier.ts:118-136` ; `payments.service.ts:201-218` |
| QR code + code PIN **à 6 chiffres** | `orders.service.ts:100-101` ; `order-notifier.ts:80-92` |
| Notification « prête » (alerte in-app + e-mail) ; rappel 30 min avant la fin du créneau | `order-notifier.ts:80-92` ; `packages/contracts/src/pickup.ts:21` ; `order-lifecycle.ts:195-220` |
| Expiration : annulée 24 h après la fin du créneau, stock remis, autorisation carte levée | `packages/contracts/src/pickup.ts:18` ; `order-lifecycle.ts:157-192` |
| Retrait gratuit, « Aucun frais de service » | `apps/web/src/features/order-tracking/PickupPassCard.tsx:59` |
| Commission plateforme : règle `commissionPercent` (défaut 1 %, bornes 0–20), prélevée **uniquement sur les paiements carte**, côté épicerie | `platform-rules.ts:14,30-37,67` ; `payments.service.ts:205-212` |
| Zones actives (table `zones`) ≠ épiceries réelles ; géolocalisation + rayon réglable ; liste d'attente si aucune épicerie à portée | `packages/db/prisma/schema.prisma:519-536` ; `apps/web/src/components/organisms/Header/LocationPickerDialog.tsx:94` ; `apps/web/src/features/stores/EpiceriesListingView.tsx:147` |
| Services d'épicerie : Click & Collect, Relais Colis, Transfert d'argent, Envoi de colis (+ boucherie halal, cosmétiques) | `apps/web/src/domain/store.ts:67-84` ; `packages/contracts/src/shops.ts:24` |
| Nouveautés = produits ajoutés depuis 14 jours | `apps/api/src/catalog/product-rules.ts:11` ; `apps/web/src/services/new-arrivals.repository.ts:39` |
| Recettes : ingrédients reliés aux vrais produits, épicerie la mieux couverte présélectionnée, pas de substitution auto (astuce éditoriale) ; avis recette = compte requis | `apps/web/src/domain/recipe.ts:131-141` ; `apps/web/src/features/recipes/RecipeOrderPanel.tsx` ; `RecipeSubstitutionTip.tsx` ; `apps/api/src/recipes/recipe-reviews.controller.ts:28-30` |
| Favoris : produits, épiceries, recettes. Alertes : étapes de commande + ventes flash anti-gaspi aux abonnés d'une épicerie favorite. **Aucune alerte « nouvel arrivage » n'est générée** (type seulement mappé) | `packages/contracts/src/favorites.ts:3` ; `order-notifier.ts:13-21` ; `apps/api/src/merchant/merchant-stock.service.ts:229-262` ; `apps/api/src/notifications/notifications.service.ts:12-14` |
| Recommander une épicerie : public, sans compte, e-mail optionnel | `packages/contracts/src/store-recommendation.ts:23-34` |
| Espace commerçant : demande + SIRET + Kbis, validation par l'équipe, catalogue, promos/ventes flash, commandes | `apps/web/src/features/merchant/merchant-onboarding.constants.ts:14-35` ; `MerchantHero.tsx:20` ; `packages/contracts/src/shops.ts:127-145` |
| Fiche produit : origine, conditionnement, allergènes/nutrition si renseignés, sinon « Informations non communiquées » | `apps/web/src/features/product-detail/productDetailViewModel.ts:47-90` ; `ProductInfoAccordions.tsx:11` |
| Local : 37 épiceries dont 34 « demo-* » (3 réelles, Saint-Étienne) | `GET /api/v1/shops` — **aucun chiffre local utilisé comme argument** |

## 2. `faq.svg` → `/main/faq`

Fichiers : `app/main/faq/page.tsx`, `src/data/faq.mock.ts` (maintenant `buildFaqItems(rules)`), `src/services/faq.repository.ts`, `src/features/faq/*`. Les réponses citent les règles plateforme (lues par `getPlatformRules()`) et les constantes de `@42markets/contracts`, aucun délai tapé en dur.

### (1) Intégré tel quel
- Eyebrow « Foire Aux Questions » (le « 02 · » est un repère Figma, retiré), H1 « FAQ Diaspora & Connaissance du Marché », accordéon beige (1re question ouverte), titre « 100% Click & Collect en Épicerie », structure des 3 cartes (badge, titre, texte, 2 puces, pied), pied de carte « Click & Collect uniquement ».

### (2) Intégré reformulé (avant → après, pourquoi)
- Sous-titre « Réponses concrètes et transparentes aux questions que notre communauté se pose tous les jours au comptoir » → « Réponses concrètes aux questions les plus fréquentes sur la commande, le paiement et le retrait en épicerie » : la FAQ répond sur les règles de la plateforme.
- Q1 « D'où proviennent les produits frais et à quel rythme arrivent-ils ? » → « D'où viennent les produits et à quel rythme arrivent-ils ? » ; réponse : place de marché, chaque épicerie s'approvisionne et met en ligne, pas de calendrier commun, nouveautés visibles 14 jours (`product-rules.ts:11`).
- Q2 « Substitution Intelligente (Maffé, Ndolé, Thiéboudienne) » → « Comment fonctionnent les recettes et le panier recette ? » : la fonction n'existe pas ; la réponse décrit le vrai fonctionnement.
- Q3 « Puis-je payer en espèces… ? » → « Comment payer ? Puis-je régler en espèces au magasin ? » : « Oui (espèces ou CB) », + carte Stripe quand l'épicerie la propose.
- Q4 « transferts d'argent (Ria, Western Union) ou les colis pays » → « transferts d'argent ou l'envoi de colis » : services déclarés par l'épicerie, sans marque.
- Q5 « Que faire si les bananes plantains sont trop mûres… » → « Que se passe-t-il si un article manque ou ne me convient pas ? » : article manquant non facturé, remise en main propre, contact/formulaire « Signaler un problème ».
- Sous-titre section « épiciers de confiance… sans attente et un échange chaleureux » → « préparées par les épiciers de votre quartier, puis remises en main propre au comptoir ».
- Carte 1 : badge « Prêt en 15 à 30 min » → « Prêt en {usePickupTime()} » (aujourd'hui « 15–20 min », règles plateforme) ; titre « Préparation Express & Soignée » → « Préparé par votre épicier » ; texte sans « cagettes étiquetées… tubercules… » ; puce « Cagettes ventilées… » → « Créneau de retrait choisi à la commande » ; pied « Disponible dans 100% des épiceries partenaires » → « Retrait aux heures d'ouverture de l'épicerie ».
- Carte 2 : badge « Accueil & Convivialité » → « Au comptoir » ; « Vérification fraîcheur en Direct » → « Vérifiez vos courses sur place » ; texte « …L'épicier ajuste immédiatement votre sac » → QR code / PIN et vue des produits avant de repartir ; puces « Remplacement instantané… », « Conseils culinaires… » → « Articles manquants non facturés », « Annulation possible tant que l'épicerie n'a pas accepté la commande » (la formule précédente « tant que la préparation n'a pas commencé » était inexacte) ; pied « …avec le sourire » → « …par le commerçant ».
- Carte 3 : « Bientôt Disponible / Livraison à Domicile en Préparation » → « Pas encore disponible / Livraison à domicile : non proposée, aucune date annoncée ».
- Bloc « Une autre question ? » (absent de la maquette, conservé car `/main/contact` existe) : « sans robot ni attente » → « notre équipe vous répond par e-mail » (formulation de la meta de `/main/contact`).
- FAQ étendue de 5 à 14 questions pour couvrir les vraies règles : délai de retrait, retrait (QR/PIN, rappel), annulation, commande non retirée (24 h), livraison, villes et liste d'attente, favoris/alertes, recommander une épicerie, espace commerçant.
- Accordéon : fond beige `mk-page`, pages en `mk-square` (le Figma est carré). `FaqAccordion` est aussi utilisé par la FAQ épiciers (`/main/commercants/ouvrir-une-boutique`) : vérifié, rendu cohérent.

### (3) Supprimé (citation, raison, preuve)
- « deux à trois arrivages directs par semaine depuis Rungis et des coopératives certifiées d'Afrique de l'Ouest, d'Afrique Centrale et des Caraïbes » : aucun fournisseur, rythme ni certification dans les données (`packages/contracts/src/catalog.ts:10-34`).
- « pour vous garantir une fraîcheur absolue » : garantie inventée.
- « Substitution Intelligente » : pas de substitution (`merchant-orders.service.ts:451-455` ; le seul outil marque « indisponible »).
- « (Ria, Western Union) » : aucun partenariat dans le code (seule trace : libellé du formulaire d'inscription épicier, `src/domain/merchant.ts:20`).
- « Cagettes ventilées pour feuilles fraîches & bananes », « Remplacement instantané en cas de préférence », « Conseils culinaires et recettes sur place », « L'épicier ajuste immédiatement votre sac » : aucune fonction correspondante.
- « Disponible dans 100% des épiceries partenaires » : une épicerie peut suspendre ses commandes (`orders.service.ts:70`, `schema.prisma:486`).
- « Nos équipes logistiques préparent actuellement la flotte de transporteurs… sacs de 25 kg… palier », « Tests pilotes en cours à Saint-Étienne », « Ouverture prochaine des tournées de quartier », « Phase d'expérimentation logistique » : `feature-flags.ts:7` (`homeDelivery: false`), aucun code de livraison.
- « épiciers de confiance », « sans attente » : non démontrables.

### (4) À fournir par vous
- Le H1 « Diaspora & Connaissance du Marché » promet du contenu de connaissance produit (maturité du plantain, igname…) que la FAQ n'a plus : fournir ce contenu éditorial, ou changer le titre.
- Réponse « villes » : « en commençant par Saint-Étienne » est la seule mention de ville en dur ; à mettre à jour à l'ouverture de Rennes/Paris.
- Si Ria / Western Union / Mondial Relay sont de vrais partenaires, fournir la preuve avant de les nommer.

## 3. `A propos.svg` → `/main/a-propos`

Fichiers : `src/features/about/*`, `app/main/a-propos/page.tsx`. Bande « Avant 42 Markets » pleine largeur comme la maquette ; `mk-square`.

### (1) Intégré tel quel
- Eyebrow « Notre histoire & notre manifeste », « Genèse d'une mission », H2 « Le manifeste de Sam & Amadou » (orthographe unique « Amadou », la maquette alterne avec « Ahmadou »), citation complète, signature « Co-fondateurs de 42 Markets · Rennes & Saint-Étienne » (**à confirmer**, §3.4), cartes « Parcourir des kilomètres » et « Courir 4 magasins différents » (récit des fondateurs), sous-titre « Trouver un paquet de fonio… », « Ce qui nous rassemble », H2 « Plus qu'une marketplace, un pont entre les cultures. » + paragraphe « Nous cartographions et outillons… ».

### (2) Intégré reformulé
- H1 « Le goût de chez nous, partout en France. » → « …près de chez vous. » (+ titre de page) : zones en table = 3, épiceries réelles uniquement à Saint-Étienne.
- « …vers les 500+ épiceries de quartier indépendantes » → « …vers les épiceries de quartier indépendantes » (chiffre retiré).
- Pastilles : « 100% Indépendant & Solidaire » → « Épiceries indépendantes » ; « Circuits courts & Quartiers » → « Commerces de quartier » ; « Click & Collect 0€ Caché » → « 0 € de frais de retrait » (`PickupPassCard.tsx:59`) ; « Terroirs Authentiques » → « Retrait en boutique ».
- Carte « Des prix exorbitants » → « Des prix qui s'envolent » (« …les revendeurs en ligne affichent parfois des tarifs sans commune mesure… ») ; tags « Jusqu'à 3h perdues par semaine » → « Du temps perdu chaque semaine » ; « +60% de surcoût moyen en ligne » → « Des surcoûts sur les produits rares ».
- Pastilles pays : 39 pays décoratifs → **uniquement les origines réellement en rayon** (API `GET /shops`, champ `origins`), chacune liée à `/main/epiceries?origine=…` (filtre existant). Un pays sans épicerie qui en vend n'apparaît plus.
- Chiffres : « 500+ Épiceries partenaires » → **compteur réel** (nombre d'épiceries listées par l'API, masqué si indisponible ou 0), description « après vérification de leur dossier par l'équipe » (`merchant-onboarding.constants.ts:16`) ; « 100% Click & Collect gratuit » → « 0 € Frais de retrait » ; « 0 km De frustration — Stock vérifié en temps réel » → « Réservé — Votre stock » (stock mis de côté à la commande, `orders.service.ts:104-120`) ; ajout « {n} min Retrait express » (règle plateforme).
- Portrait des fondateurs → carré avec initiales « SA ».
- Bloc final « Prêt à retrouver les saveurs de la maison ? » (`JoinCta`) conservé alors qu'il n'est **pas dans la maquette** : une spec précédente le demandait (commentaire de `AboutTemplate`). À retirer si vous préférez coller à la maquette. Sa mise en page était cassée (colonne flex posée sur un wrapper de `BannerSurface`) : corrigée.

### (3) Supprimé
- « 500+ » (hero et tuile) et « 10 000+ Produits authentiques / Légumes frais, féculents, épices pures, condiments et poissons fumés » : aucun comptage produit public, chiffres inventés.
- « Aucun frais caché ni commission abusive sur votre panier » : une commission existe côté épicerie sur les paiements carte (`platform-rules.ts:30-37`) ; reformulé en « aucun frais de service ».
- « Stock vérifié en temps réel avant même de vous déplacer » : pas de synchronisation avec les caisses.
- « Jusqu'à 3h », « +60% de surcoût moyen » : chiffres sans source ; « marges démesurées… plateformes sans scrupule… doubler les tarifs réels » : accusation non étayée.
- « Circuits courts », « Terroirs Authentiques », « Solidaire » : aucune donnée ni certification.
- Anciennes tuiles « 15 min / Réservé / 24 h » : « 24 h de marge » déplacée dans la FAQ.

### (4) À fournir par vous
- **Photo des fondateurs** : la maquette contient une photo, je ne la reprends pas (provenance inconnue, risque de photo d'illustration présentée comme les fondateurs). Fournir la vraie photo ou rester sur les initiales.
- Confirmer l'histoire : prénoms (Sam, Amadou/Ahmadou), « deux enfants de la diaspora », villes « Rennes & Saint-Étienne », authenticité de la citation.
- Tagline : garder « près de chez vous » ou repasser à « partout en France » quand la couverture le permettra.
- Récit « Avant 42 Markets » (trajets, prix, 4 magasins) : à valider ; fournir une source si vous voulez réintroduire des chiffres (3 h, +60 %).
- Compteur : en local il affiche 37 (dont 34 épiceries de démo) ; en production il affichera le vrai nombre (aujourd'hui très faible). À supprimer si vous préférez ne rien afficher.

## 4. `Main.svg` — Conditions Générales Vendeurs (page légale, **non touchée**)

L'autre agent a déjà réduit `SellerTermsContent.tsx` à ce que fait la plateforme. Écarts maquette → code à ne pas réintroduire :
- « Starter 12 % TTC / Pro Artisan 29 € HT par mois + 8 % (dès 80 commandes) / exemple 44 € » : une seule règle `commissionPercent` (défaut 1 %), uniquement paiement carte ; aucun abonnement facturé (`plan` est un champ de formulaire, `schema.prisma:572`).
- « Reversement J+7 chaque lundi », « compte de cantonnement agréé ACPR / séquestre », « Factur-X mensuel » : paiement direct sur le compte Stripe de l'épicerie ; Factur-X absent du code.
- « paiement intégralement sécurisé sans risque d'impayé client » : faux pour le paiement sur place.
- « Substitution sans surcoût via l'interface » : fonction inexistante. « Emballage achevé 15 minutes avant le créneau » : règle inexistante.
- « code d'authentification à 4 chiffres » : le code est à **6 chiffres** (`orders.service.ts:101`).
- « Panier Malin, rabais minimal de 30 % » : absent du code. « Cour d'Appel de Saint-Étienne » : à faire vérifier par un juriste.
- « Support : 04 77 00 42 42 », Kbis < 3 mois, Cerfa DDPP, RC pro, RIB/KYC en dépôt : la demande ne collecte que SIRET + Kbis ; téléphone/support à fournir.

## 5. `Main (1).svg` — Médiation & Rétractation (page légale, **non touchée**)

À ne pas réintroduire (aucun support dans le code) :
- « Mon Cabas > Signaler un incident », photo sous 2 heures, remboursement/avoir immédiat : aucune fonction (seul recours : `/main/contact?motif=probleme`).
- « Délai moyen de prise en charge… moins de 48 heures ouvrées » : aucun SLA.
- « denrées détruites 4 heures après le créneau », « conservées 5 jours ouvrés », « report de retrait depuis votre espace » : la règle réelle est l'annulation 24 h après la fin du créneau (`pickup.ts:18`), sans report.
- « Séquestre bancaire garanti jusqu'à confirmation de livraison conforme » : pas de séquestre.
- Référence d'exemple « #42M-8921 » : les références sont `CMD-XXXXXX` (`orders.service.ts`).
- À fournir : raison sociale « 42 Markets SAS — RCS Saint-Étienne », e-mail de réclamation, médiateur (CNPM/FEVAD, homologation CECMC), adresses (« 27 avenue de la Libération », « 1 Place Jean Jaurès »), date de mise à jour : `src/config/legal-entity.ts` les laisse à `null` tant qu'ils ne sont pas vérifiés.

## 6. `Comment ça marche.svg` → `/main/comment-ca-marche`

Fichiers : `src/features/how-it-works/*`.

### (1) Intégré tel quel
- Eyebrow « Le parcours en 4 étapes », H1 « Comment ça marche ? », chip « Simple • Rapide • Sans engagement » (compte gratuit, aucun abonnement client), titres des 4 étapes, chip « Rayon de proximité personnalisé » (`LocationPickerDialog.tsx`, `feature-flags.ts:13`), bandeau recette, titre et 2 boutons de « Prêt à retrouver les saveurs de la maison ? », « Nos valeurs / Les 3 Engagements 42 Markets », titres des engagements 01 et 02.

### (2) Intégré reformulé
- Sous-titre « Une interface épurée pensée pour la règle des 3 clics : … sans perdre votre après-midi » → « Trouvez une épicerie près de chez vous, réservez vos produits en ligne et retirez-les en boutique : tout le parcours tient en 4 étapes ».
- Étape 1 : « …épiceries exotiques indépendantes et authentiques… » → sans « authentiques ».
- Étape 2 : « arrivages frais du jour… aux prix réels du magasin » → « nouveautés, épices, tubercules et produits secs de chaque épicerie, aux prix fixés par l'épicier » ; chip « Stocks synchronisés en direct » → « Stock visible avant de commander ».
- Étape 3 : « en 15 à 30 minutes. Zéro frais de livraison, zéro intermédiaire inutile » → créneau choisi ou express en {n} min (règle plateforme), « Retrait gratuit, paiement sur place ou par carte quand l'épicerie le propose » ; chip « Préparation soignée & rapide » → « Créneau de retrait au choix ».
- Étape 4 : « échangez un sourire chaleureux… sans attendre le goût authentique » → alerte « prête », QR code ou code PIN, « retrouvez le goût de chez vous » ; chip « Retrait sans file d'attente » → « QR code ou code PIN au comptoir ».
- Teaser recette : « 42 Markets coche automatiquement la pâte d'arachide artisanale, les gombos frais et la viande chez l'épicerie la plus proche » → présélection des ingrédients en stock chez l'épicerie qui en propose le plus (`recipe.ts:131-141`), à décocher puis ajouter au cabas.
- CTA : « Rejoignez des milliers de familles qui cuisinent… » → « Cuisinez vos plats préférés sans compromis… » ; « Inscription instantanée » → « Inscription en ligne » (la boutique ouvre après validation du dossier) ; « Aucun engagement » → « Sans engagement de durée » (libellé des conditions vendeurs).
- Engagement 02 : « 100% de la valeur de vos achats va directement à l'artisan… sans prélever de marges destructrices » → paiement sur place ou carte, rien ajouté à la note, « 42 Markets se rémunère auprès des épiceries, jamais auprès de vous ».
- Engagement 03 : « Authenticité & traçabilité » → « Authenticité & information produit » (origine, conditionnement, allergènes si renseignés).
- Sous-titre des valeurs : « ceux qui cultivent, importent et vendent » → « les épiciers indépendants qui sélectionnent et vendent ».
- Correctif : colonne flex du bloc CTA posée sur le mauvais élément (icône, boutons et mentions collés) ; cartes d'étapes de même hauteur.

### (3) Supprimé
- « règle des 3 clics » (promesse non mesurée) ; « en 15 à 30 minutes » (chiffre en dur) ; « Stocks synchronisés en direct » (pas de synchro caisse) ; « Retrait sans file d'attente » ; « Préparation soignée » ; « des milliers de familles » (aucun chiffre) ; « Inscription instantanée » ; « 100% de la valeur… » (commission carte, `payments.service.ts:205-212`) ; « Des produits récoltés et préparés selon les méthodes traditionnelles, préservant la fraîcheur, les arômes d'origine et la richesse nutritive » (aucune donnée de production ni traçabilité dans le code).

### (4) À fournir par vous
- Confirmer que les recettes « Mafé » et « Colombo » sont publiées en production (présentes en local : `mafe-onctueux-boeuf-pate-arachide`, `colombo-cabri-christophines`).
- Confirmer « Pensé par et pour la diaspora » (dépend de l'histoire des fondateurs).
- Décider si la rémunération par commission des épiceries peut être dite publiquement (engagement 02).

## 7. Constats hors périmètre (non modifiés)
- Header des maquettes : « Club Terroir Gold » n'existe que dans les stories, pas dans l'app.
- `merchant-onboarding.constants.ts` (page commerçant) : « Fraîcheur & sélection à la source… origine géographique certifiée » et « Traçabilité DGCCRF » (même type d'affirmation non étayée) ; FAQ épicier « Aucun paiement ne transite par 42 Markets aujourd'hui », fausse dès que le paiement carte Stripe est actif.

## 8. Vérifications
- `tsc --noEmit` (web, hors `.next/`) : 0 erreur.
- `eslint` sur tous les fichiers touchés : 0 problème.
- `vitest run --project unit` : 86 fichiers, 732 tests passent. Ajoutés : `src/data/faq.mock.test.ts` (règles citées, constantes, pas de livraison/partenaire inventé, slugs uniques, JSON-LD) et `src/features/about/about.constants.test.ts` (puces d'origine, statistiques, compteur).
- Captures 1440 / 390 (serveur dev `[::1]:3000`) : aucun débordement horizontal.

## 9. Fichiers modifiés
`app/main/faq/page.tsx`, `app/main/a-propos/page.tsx`, `src/data/faq.mock.ts`, `src/services/faq.repository.ts`, `src/features/faq/{FaqHero,FaqAccordion,FaqTemplate,ClickCollectCard,ClickCollectSection}.tsx`, `src/features/about/{AboutHero,AboutTemplate,ChallengesSection,CountriesSection,CountryChipsGrid,ManifestoSection,about.constants}.ts(x)`, `src/features/how-it-works/{HowItWorks.constants,HowItWorksHero,HowItWorksStepCard,HowItWorksSteps,HowItWorksTemplate,JoinCta,RecipeBasketTeaser,ValuesSection}`, + 2 fichiers de test. Aucun fichier légal touché. `src/lib/routing/routes.ts` apparaît modifié dans le dépôt mais ce n'est pas de moi (autre agent).
