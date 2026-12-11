# Stripe Connect — paiement par carte des épiceries

## En bref

- Chaque épicerie a **son propre compte Stripe** (Accounts v2, configuration `merchant`, Dashboard Stripe complet).
- Les paiements sont des **paiements directs** créés sur le compte de l'épicier. L'épicier est donc le vendeur : son nom apparaît sur le relevé du client, il paie les frais Stripe et il gère ses litiges depuis son Dashboard Stripe.
- Au retrait, on débite le montant réellement remis et on garde la **commission 42 Markets de 1 %** (`application_fee_amount`, constante `PLATFORM_COMMISSION_PERCENT` dans `packages/contracts/src/payments.ts`).
- La carte n'est proposée que si le compte de l'épicier est **`ENABLED`** : paiements par carte **et** virements actifs. Le statut est revérifié auprès de Stripe à chaque commande.

### Pourquoi des paiements directs, pas des paiements « destination »

Nous avons testé en mode test : la plateforme n'a pas le droit d'être responsable des pertes. Stripe refuse `losses_collector: "application"` avec l'erreur `account_creation_losses_collector_unavailable`, et redirige vers le mode « managed risk », où Stripe porte le risque. Or les comptes « recipient », nécessaires aux paiements destination, exigent que la plateforme porte ce risque. La seule configuration acceptée est donc `merchant` + `losses_collector: "stripe"` + `fees_collector: "stripe"`, avec des paiements directs.

Si Stripe autorise un jour la plateforme à porter les pertes, on pourra repasser aux paiements destination. Ce serait une décision produit et juridique : la plateforme deviendrait alors le vendeur.

### Création du compte (plateformes françaises)

Pour une plateforme basée en France, Stripe impose que les informations d'identité d'un compte « merchant » passent par un **account token**. L'API crée ce token avec la **clé publique**. Il ne contient que le nom de l'épicerie et l'e-mail du propriétaire. Tout le reste (type d'entreprise, secteur, représentant légal, IBAN…) est saisi par l'épicier sur la **page d'inscription hébergée par Stripe**. Rien de tout cela ne transite par nos serveurs ni n'est stocké chez nous.

## Variables d'environnement (API)

| Variable | Rôle |
| --- | --- |
| `STRIPE_SECRET_KEY` | Clé secrète (`sk_…`). Vide = paiement par carte désactivé partout. Elle ne doit jamais être exposée au front. |
| `STRIPE_PUBLISHABLE_KEY` | Clé publique (`pk_…`), utilisée uniquement côté API pour créer les account tokens. En live, il faut une clé **live**. |
| `STRIPE_WEBHOOK_SECRET` | Secret de signature de l'endpoint webhook « Votre compte ». |
| `STRIPE_CONNECT_WEBHOOK_SECRET` | Secret de signature de l'endpoint webhook « Comptes connectés ». Facultatif en local. |
| `FRONTEND_URL` | Sert à construire les URLs de retour Stripe (`/commercant/paiements?stripe=retour`) et de rafraîchissement (`/commercant/versements/stripe`). |

Le front (`apps/web`) n'a besoin d'aucune clé Stripe : le paiement passe par Stripe Checkout hébergé et l'inscription par les Account Links.

Les tests de l'API suppriment les clés Stripe au démarrage (`apps/api/test/jest.setup.mjs`) et n'appellent jamais Stripe.

## Webhooks

Les deux endpoints pointent vers la même URL : `POST {API}/api/v1/payments/stripe/webhook`.
L'API vérifie la signature avec l'un ou l'autre secret, et chaque événement n'est traité qu'une fois (table `stripe_webhook_events`).

**Endpoint « Votre compte »** → `STRIPE_WEBHOOK_SECRET`. Il reçoit les événements des commandes payées avant Connect, sur le compte plateforme :
- `checkout.session.completed`
- `checkout.session.expired`
- `checkout.session.async_payment_failed`
- `payment_intent.canceled`

**Endpoint « Comptes connectés »** (Connect) → `STRIPE_CONNECT_WEBHOOK_SECRET` :
- `account.updated` : relit le compte et recalcule le statut ;
- `capability.updated` : même traitement ;
- `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_failed`, `payment_intent.canceled` : les paiements des épiceries vivent sur leurs comptes.

En local, une seule commande couvre les deux endpoints, avec le même secret (`STRIPE_WEBHOOK_SECRET`) :

```sh
stripe listen --forward-to localhost:4000/api/v1/payments/stripe/webhook \
              --forward-connect-to localhost:4000/api/v1/payments/stripe/webhook \
              --events checkout.session.completed,checkout.session.expired,checkout.session.async_payment_failed,payment_intent.canceled,account.updated,capability.updated
```

## Parcours de l'épicier

1. Il ouvre **Espace commerçant → Paiements** (`/commercant/paiements`).
2. Statut `NOT_CONNECTED` : le **propriétaire** clique sur « Connecter mon compte Stripe ». L'API crée le compte Stripe : un seul par épicerie, grâce à une écriture conditionnelle et à la clé d'idempotence `connect-account-<shopId>`. Elle génère ensuite un lien d'inscription à usage unique, avec `collection_options.fields = eventually_due`.
3. Il remplit le formulaire chez Stripe, puis revient sur `/commercant/paiements?stripe=retour`. La page **demande à l'API de relire le compte chez Stripe**. Un retour ne vaut jamais validation.
4. Lien expiré ou déjà utilisé : Stripe le renvoie vers `/commercant/versements/stripe`, qui génère un nouveau lien et le redirige.
5. Ensuite, `account.updated` met le statut à jour automatiquement. Le bouton « Actualiser le statut » force une relecture.
6. Le bouton « Compléter la vérification Stripe » / « Reprendre l'inscription » rouvre la page Stripe à tout moment.

**Droits d'accès** :
- tous les membres de l'équipe voient le statut et peuvent l'actualiser ;
- seul le propriétaire peut ouvrir ou compléter le compte (permission `payouts:manage`) ;
- un non-membre reçoit une 404 ;
- la boutique est toujours résolue côté serveur à partir des appartenances réelles de l'utilisateur.

### Statuts

Le statut est calculé par `apps/api/src/payments/stripe-account-status.ts` à partir de ce que renvoie Stripe (vue v1 du compte : `requirements.*`, `capabilities.*`, `charges_enabled`, `payouts_enabled`, `details_submitted`).

| Statut | Condition |
| --- | --- |
| `NOT_CONNECTED` | Aucun compte Stripe |
| `DISABLED` | `disabled_reason` = `rejected.*` ou `listed` |
| `ENABLED` | `card_payments` actif + `charges_enabled` + `payouts_enabled` |
| `ONBOARDING_REQUIRED` | Formulaire jamais soumis (`details_submitted = false`) |
| `RESTRICTED` | `currently_due` ou `past_due` non vide |
| `PENDING` | Le reste (vérification en cours) |

En base (`shops`), on stocke :
- le statut ;
- un instantané avec les capacités, le motif de désactivation et les **clés** des informations demandées (par exemple `representative.dob.day`). Jamais leurs valeurs : aucune date de naissance, adresse ou pièce d'identité n'est stockée ;
- la date de la dernière synchronisation.

## Tester en mode test

- **Compte restreint** : lancez l'inscription, puis quittez la page Stripe sans la terminer. Au retour, le statut est `ONBOARDING_REQUIRED` ou `RESTRICTED`, et la page Paiements liste les informations manquantes.
- **Compte activé** : allez au bout de l'inscription avec les données de test proposées par Stripe (bouton de remplissage automatique en mode test, ou valeurs de https://docs.stripe.com/connect/testing). Le statut passe à `PENDING`, puis à `ENABLED` via `account.updated` ou « Actualiser le statut ».
- **Paiement** : une fois l'épicerie `ENABLED`, passez une commande « Payer en ligne » avec la carte `4242 4242 4242 4242`, puis remettez-la au retrait. Dans le Dashboard Stripe du compte connecté, vous verrez le paiement débité pour le montant remis, et la commission de 1 % comme frais d'application.
- Aucune opération financière réelle n'a lieu avec les clés `sk_test_` / `pk_test_`.

## Passer en live

1. Dans le Dashboard en **live**, terminer l'activation du compte plateforme et la configuration Connect (profil de plateforme, branding de la page d'inscription).
2. Créer les deux endpoints webhooks live, avec les événements ci-dessus.
3. Renseigner sur l'hébergement de l'API : `STRIPE_SECRET_KEY=sk_live_…`, `STRIPE_PUBLISHABLE_KEY=pk_live_…`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CONNECT_WEBHOOK_SECRET`, `FRONTEND_URL` (URL publique). Utiliser de préférence le coffre de secrets de l'hébergeur, et à terme une clé restreinte (`rk_live_…`).
4. Les comptes créés en test n'existent pas en live : chaque épicier refait son inscription.

## Actions manuelles dans le Dashboard Stripe

- Les deux comptes « Restricted » visibles dans le Dashboard de test (`acct_1UkMnbRZHNFlgPzC` et `acct_1UkMnbRZHNkn84qN`) ont été créés automatiquement lors de l'activation de Connect. **Aucune épicerie ne les utilise.** Vous pouvez les ignorer ou les supprimer.
- Connect → paramètres : personnaliser la page d'inscription (nom, logo, couleurs 42 Markets).
- Webhooks : créer les endpoints décrits plus haut, en test puis en live.
