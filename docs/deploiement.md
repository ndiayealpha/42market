# Déploiement en production (un seul serveur, Docker)

Tout tourne sur un seul serveur avec Docker Compose ([docker-compose.prod.yml](../docker-compose.prod.yml)).

```
Internet ─▶ caddy (HTTPS auto) ─┬─▶ web (Next.js) ─▶ api (NestJS) ─▶ postgres (PostGIS), redis
                                └─▶ api : webhook Stripe uniquement
            worker : tâches chaque minute (relance puis annulation des commandes non acceptées, rappels, non retirées, paiements abandonnés)
            backup : sauvegarde quotidienne de la base et des fichiers envoyés
```

Seul Caddy est exposé, sur les ports 80 et 443. L'API, Postgres et Redis restent sur le réseau privé Docker. Le navigateur ne parle qu'au front, qui appelle l'API en interne. La seule route de l'API joignable depuis Internet est le webhook Stripe, dont l'API vérifie la signature.

| Service | Rôle |
|---|---|
| `caddy` | HTTPS (certificat Let's Encrypt automatique), redirection de `www.` vers le domaine principal |
| `web` | Front Next.js en build `standalone` ([docker/web/Dockerfile](../docker/web/Dockerfile)) |
| `migrate` | Applique les migrations Prisma, puis s'arrête. `api` et `worker` attendent qu'il ait réussi. Il ne lance **jamais** le seed. |
| `api` | API NestJS, healthcheck sur `/health` (Postgres + Redis) |
| `worker` | Tâches BullMQ (même image que l'API) |
| `postgres` | PostGIS 17, données dans le volume `postgres_data` |
| `redis` | Files de tâches, persistance AOF |
| `backup` | `pg_dump` et archive des fichiers envoyés, chaque jour, dans `./backups` |

## 1. Préparer le serveur

1. **VPS** : 2 vCPU, 4 Go de RAM, 40 Go de disque minimum (voir « Petit serveur » plus bas), 8 Go de RAM recommandés. Il doit être en **x86-64**, car l'image `postgis/postgis` n'existe qu'en amd64. Exemples : Hetzner CX33 (ou CPX22), un VPS OVHcloud avec 8 Go de RAM ou Scaleway DEV1-M — jamais un serveur Arm (Hetzner CAX…), sous Ubuntu 24.04.
2. **DNS** : un enregistrement `A` (et `AAAA` si IPv6) pour `DOMAIN` et pour `www.DOMAIN`, pointant vers l'IP du serveur.
3. **Pare-feu** : ouvrir seulement 22, 80, 443/tcp et 443/udp.
   ```bash
   ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443 && ufw enable
   ```
   Docker contourne `ufw` pour les ports publiés. C'est sans risque ici, car seul Caddy en publie.
4. **Docker** : installer Docker Engine et le plugin Compose (https://docs.docker.com/engine/install/ubuntu/). Ajouter l'utilisateur de déploiement au groupe `docker`.
5. **Code** : cloner le dépôt, par exemple dans `/opt/42markets`. Si le dépôt est privé, utiliser une *deploy key* GitHub en lecture seule.

## 2. Configurer

```bash
cd /opt/42markets
cp .env.prod.example .env.prod && chmod 600 .env.prod
```

Remplir **toutes** les valeurs avec des secrets **nouveaux**, jamais ceux du dev :
- `openssl rand -hex 24` pour `POSTGRES_PASSWORD` ;
- `openssl rand -base64 32` pour `SESSION_SECRET` ;
- `openssl rand -hex 32` pour `JWT_SECRET` ;
- `npx web-push generate-vapid-keys` pour les clés VAPID.

Le fichier `.env.prod` reste sur le serveur et n'est jamais commité.

**Connexion Google** (facultatif) : dans Google Cloud Console, configurez l'écran de consentement OAuth (domaine autorisé, liens vers `/main/politique-de-confidentialite` et `/main/cgv`), puis créez un ID client OAuth « Application Web » avec l'URI de redirection `https://DOMAIN/api/auth/oauth/google/callback`. Renseignez `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET`. Vides, le bouton « Continuer avec Google » reste désactivé. Un compte existant est lié automatiquement si Google certifie que l'adresse est vérifiée ; un compte créé avec Google n'a pas de mot de passe tant que la personne n'en crée pas un via « Mot de passe oublié ».

**E-mails** : il faut un fournisseur SMTP transactionnel (Brevo, Resend, Scaleway TEM…) sur le port 587. Le domaine expéditeur de `SMTP_FROM` doit être vérifié (SPF et DKIM), sinon les e-mails de vérification de compte finissent en spam.

## 3. Premier lancement

```bash
./scripts/prod.sh up -d --build
./scripts/prod.sh ps                 # tout doit être "healthy" ou "running" ; migrate doit être "exited (0)"
./scripts/prod.sh logs migrate       # migrations appliquées
./scripts/prod.sh logs -f worker     # les tâches tournent
```

`scripts/prod.sh` est un raccourci pour `docker compose -f docker-compose.prod.yml --env-file .env.prod`. Toutes les sous-commandes de Compose fonctionnent avec.

Le premier build prend quelques minutes. Caddy obtient le certificat HTTPS dès que le DNS pointe vers le serveur.

### Localisation des nouveaux visiteurs (facultatif)

À sa première visite, un visiteur arrive sur sa ville, devinée à partir de son IP, plutôt que sur Saint-Étienne. Pour cela, l'API lit une base locale : l'IP n'est envoyée à aucun service tiers. Téléchargez cette base une fois (environ 120 Mo dans `data/geoip/`), puis tous les mois :

```bash
./scripts/update-geoip.sh
# cron sur l'hôte : 0 4 3 * * cd /srv/42markets && ./scripts/update-geoip.sh
```

L'API prend en compte la nouvelle base sans redémarrage. Sans cette base, le site s'ouvre sur Saint-Étienne, comme avant. La base « IP to City Lite » de DB-IP est sous licence CC BY 4.0 : le pied de page affiche donc la mention « IP Geolocation by DB-IP ».

### Petit serveur (4 Go de RAM, 40 Go de disque — ex. OVH VPS-1)

Le site tourne sans problème sur un petit serveur, qui occupe environ 1,5 Go de RAM en fonctionnement. Ce qui est juste, c'est la **construction** des images. Trois précautions :

1. **Ajouter 4 Go de swap**, une seule fois :
   ```bash
   sudo fallocate -l 4G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
   echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
   ```
2. **Construire les images une par une** au lieu de `up -d --build`, puis nettoyer le cache de build :
   ```bash
   ./scripts/prod.sh build web && ./scripts/prod.sh build api && ./scripts/prod.sh build migrate
   ./scripts/prod.sh up -d
   docker builder prune -f && docker image prune -f
   ```
   Autre solution : construire les images sur GitHub (voir « Déploiement automatique »). Le serveur n'a alors plus rien à compiler.
3. **Garder moins de sauvegardes** : mettre `BACKUP_RETENTION_DAYS=7` dans `.env.prod`, et surveiller l'espace disque avec `df -h`.

**Base vide** : n'exécutez **pas** le seed, il crée des épiceries de démo. Le premier compte admin se crée ainsi :
1. inscrivez-vous normalement sur le site ;
2. passez ce compte en admin directement en base :
   ```bash
   ./scripts/prod.sh exec postgres psql -U markets -d 42markets \
     -c "update users set role = 'ADMIN' where email = 'vous@exemple.fr';"
   ```

## 4. Stripe en production

Voir aussi [stripe-connect.md](stripe-connect.md).

1. Utilisez les clés **live** (`sk_live_…`, `pk_live_…`). Le profil de plateforme Connect doit être activé dans le Dashboard.
2. Dans Dashboard → Développeurs → Webhooks, créez **deux** endpoints vers `https://DOMAIN/api/v1/payments/stripe/webhook` :
   - l'un pour les événements de **votre compte**, son secret va dans `STRIPE_WEBHOOK_SECRET` ;
   - l'autre pour les événements des **comptes connectés**, son secret va dans `STRIPE_CONNECT_WEBHOOK_SECRET`.
3. Abonnez chacun aux mêmes événements : `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_failed`, `payment_intent.canceled`, `account.updated`, `capability.updated`.
4. Appliquez les nouveaux secrets : `./scripts/prod.sh up -d`.

La commande est aussi confirmée au retour de la page de paiement, en interrogeant Stripe directement. Les webhooks restent toutefois indispensables, notamment pour les pages de paiement expirées et les comptes des épiceries.

## 5. Mettre à jour

Sur le serveur, le build se fait sur place :

```bash
cd /opt/42markets && git pull
./scripts/prod.sh up -d --build      # migrate s'exécute avant que la nouvelle API démarre
```

Les migrations sont **additives** : un ancien conteneur continue de fonctionner pendant qu'elles s'appliquent.

### Déploiement automatique (facultatif)

Le workflow [deploy.yml](../.github/workflows/deploy.yml) se lance **manuellement** depuis Actions → Deploy → *Run workflow*. Il publie les images `api`, `migrate` et `web` sur GHCR (`ghcr.io/<owner>/<repo>/…:<sha>`). Il ne déploie que si la variable `DEPLOY_ENABLED` vaut `true`.

Mise en place :
1. **Variables du dépôt** : `DEPLOY_ENABLED=true`, `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_PATH` (par exemple `/opt/42markets`).
2. **Secrets de l'environnement `production`** :
   - `DEPLOY_SSH_KEY` : clé privée d'une paire dédiée, dont la clé publique est dans `~/.ssh/authorized_keys` du serveur ;
   - `DEPLOY_SSH_KNOWN_HOSTS` : la sortie de `ssh-keyscan <serveur>`.
3. **Accès aux images** : si les paquets GHCR sont privés, sur le serveur, lancez une fois `docker login ghcr.io` avec un token `read:packages`.

Le workflow fait ensuite `git checkout <sha>`, `pull` des images, puis `up -d --no-build`.

## 6. Sauvegardes et restauration

Le service `backup` écrit chaque jour `backups/db-<date>.dump` et `backups/uploads-<date>.tar.gz`, et les garde `BACKUP_RETENTION_DAYS` jours.

**Il faut aussi les copier hors du serveur**, sinon elles disparaissent avec le disque. Par exemple avec `rclone` vers un stockage S3 ou une Storage Box, via un cron sur l'hôte :

```cron
30 4 * * * rclone copy /opt/42markets/backups remote:42markets-backups --max-age 48h
```

**Restaurer la base**, ce qui écrase les données actuelles. Les commandes utilisent `markets` et `42markets`, les valeurs par défaut de `.env.prod.example` : adaptez-les si vous les avez changées.

```bash
./scripts/prod.sh stop api worker web
./scripts/prod.sh exec -T postgres pg_restore -U markets -d 42markets --clean --if-exists --no-owner < backups/db-<date>.dump
./scripts/prod.sh start api worker web
```

**Restaurer les fichiers envoyés** :

```bash
docker run --rm -v 42markets_uploads:/data -v "$PWD/backups":/backups alpine \
  sh -c 'tar -xzf /backups/uploads-<date>.tar.gz -C /data'
```

Faites un essai de restauration sur une autre machine avant d'en avoir besoin.

## 7. Exploitation

| Besoin | Commande |
|---|---|
| État des services | `./scripts/prod.sh ps` |
| Logs | `./scripts/prod.sh logs -f api` (ou `web`, `worker`, `caddy`) |
| Santé de l'API | `./scripts/prod.sh exec api wget -qO- http://127.0.0.1:4000/health` |
| Shell SQL | `./scripts/prod.sh exec postgres psql -U markets -d 42markets` |
| Redémarrer un service | `./scripts/prod.sh restart worker` |

**Limites de débit** : l'API limite les requêtes par IP de client. Cela couvre la connexion, l'inscription, le formulaire de contact, etc. Caddy transmet l'IP réelle du client au front, qui la relaie à l'API. L'API ne lit cette IP que si la requête vient du réseau privé (`TRUST_PROXY=uniquelocal`).

## 8. Pré-production

Une deuxième stack sur le **même serveur**, totalement séparée de la production ([docker-compose.preprod.yml](../docker-compose.preprod.yml)). Elle sert à tester une branche avec des données de travail (par exemple tes données locales) avant de la mettre en prod.

```
Internet ─▶ caddy (celui de la PROD) ─┬─▶ DOMAIN          ─▶ web ─▶ api …            (prod)
                                      └─▶ preprod.DOMAIN  ─▶ preprod-web ─▶ preprod-api ─▶ postgres, redis de la pré-prod
```

| | Production | Pré-production |
|---|---|---|
| Dossier | `/opt/42markets` | `/opt/42markets-preprod` (un 2ᵉ clone, sur la branche à tester) |
| Projet Compose | `42markets` | `42markets-preprod` |
| Base, Redis, fichiers envoyés | volumes `42markets_*` | volumes `42markets-preprod_*` |
| Images | `…:latest` | `…:preprod` (un build de pré-prod ne remplace jamais celui de la prod) |
| Secrets | `.env.prod` | `.env.preprod`, avec des valeurs **différentes** |
| Accès | public | mot de passe (Caddy) + `noindex` |
| Stripe / e-mails | clés live, vrai SMTP | clés **test**, SMTP de test (ou aucun) |

Mémoire : compter environ 1 à 1,5 Go de plus. Avec 8 Go, elle peut tourner en permanence. Sinon, `./scripts/preprod.sh stop` quand elle ne sert pas.

### Mise en place (une fois)

1. **DNS** : un enregistrement `A` `preprod` vers l'IP du serveur.
2. **Clone** :
   ```bash
   git clone <dépôt> /opt/42markets-preprod && cd /opt/42markets-preprod
   git checkout <branche à tester>
   cp .env.preprod.example .env.preprod && chmod 600 .env.preprod   # puis tout remplir, secrets NOUVEAUX
   mkdir -p data/geoip   # facultatif : cp /opt/42markets/data/geoip/* data/geoip/
   ```
3. **Site Caddy**, dans le dossier de la **production** (fichier jamais commité) :
   ```bash
   cd /opt/42markets && git pull
   cp docker/caddy/preprod.caddy.example docker/caddy/sites/preprod.caddy
   ./scripts/prod.sh exec caddy caddy hash-password     # tape le mot de passe choisi, copie le hash
   nano docker/caddy/sites/preprod.caddy                 # domaine, utilisateur, hash
   ```
4. **Démarrer la pré-prod**, puis recharger la prod pour qu'elle serve le nouveau site :
   ```bash
   cd /opt/42markets-preprod && ./scripts/preprod.sh up -d --build
   cd /opt/42markets && ./scripts/prod.sh up -d caddy       # recrée caddy avec le dossier sites/
   ```
   Ensuite, après chaque modification de `preprod.caddy` : `./scripts/prod.sh exec caddy caddy reload --config /etc/caddy/Caddyfile`.

Si la pré-prod est arrêtée, son adresse répond « 502 » ; la production n'est pas affectée.

### Copier tes données locales dans la pré-prod

Depuis ta machine, à la racine du dépôt (ta base locale doit tourner) :

```bash
./scripts/preprod-push-data.sh ubuntu@<ip-du-serveur>
```

Le script lit ta base locale sans la modifier, l'envoie avec `.data/uploads` par SSH, puis lance [preprod-restore.sh](../scripts/preprod-restore.sh) sur le serveur. Celui-ci **remplace** la base et les fichiers de la pré-prod (jamais ceux de la prod), vide son Redis, puis redémarre la stack ; les migrations en attente s'appliquent au démarrage. Les images fixes (`apps/web/public/…`) arrivent avec le code.

Les comptes de test du seed (et leur mot de passe connu) arrivent avec les données : c'est pour ça que le site est protégé par mot de passe.

### Mettre à jour la pré-prod

```bash
cd /opt/42markets-preprod && git fetch && git checkout <branche> && git pull
./scripts/preprod.sh up -d --build
```

## Recette après la mise en ligne

1. Inscription, puis réception de l'e-mail de vérification.
2. Demande d'ouverture d'épicerie, puis validation par l'admin.
3. Inscription de l'épicerie sur Stripe, jusqu'au statut « Actif ».
4. Commande payée par carte : la commande apparaît chez l'épicier, puis le retrait déclenche l'encaissement.
5. Une commande non retirée est annulée par le worker (voir `logs worker`).
6. Le lendemain, un fichier `backups/db-*.dump` existe et a bien été copié hors du serveur.
