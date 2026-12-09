# 42 Markets

[![CI](https://github.com/ndiayealpha/42market/actions/workflows/ci.yml/badge.svg)](https://github.com/ndiayealpha/42market/actions/workflows/ci.yml)

Marketplace d'épiceries locales en click & collect. Monorepo pnpm + Turborepo.

## Prérequis

- Node 22 (voir `.nvmrc` — `nvm use`)
- [pnpm](https://pnpm.io) (`corepack enable` l'installe automatiquement à la bonne version, lue depuis `package.json#packageManager`)
- Docker + Docker Compose (pour l'infra : Postgres/PostGIS, Redis, Meilisearch, stockage S3, SMTP de dev)

## Démarrage (5 commandes)

```bash
pnpm install
cp .env.example .env            # puis renseigner SESSION_SECRET, GARAGE_RPC_SECRET, GARAGE_ADMIN_TOKEN (openssl rand -hex 32 / -base64 32)
cp apps/web/.env.example apps/web/.env.local   # Next.js ne lit que son propre dossier — voir plus bas
pnpm docker:up
pnpm db:migrate && pnpm db:seed
```

### Sans Docker

Si Docker n'est pas installé/disponible, `pnpm local-db:up` remplace `pnpm docker:up` pour Postgres+PostGIS et Redis (Meilisearch/Garage/Mailpit restent indisponibles — sans impact tant qu'aucun module fonctionnel ne les consomme) :

```bash
pnpm install
cp .env.example .env            # puis, PARTICULARITÉ sans Docker : DATABASE_URL doit pointer sur le port 5433, pas 5432 (voir commentaire dans .env.example)
cp apps/web/.env.example apps/web/.env.local
pnpm local-db:up
pnpm db:migrate && pnpm db:seed
```

`pnpm local-db:up` installe tout sans sudo, à l'intérieur de `.devtools/` (gitignored) — aucune modification du système : Postgres+PostGIS via un environnement [conda-forge](https://conda-forge.org/) téléchargé via [micromamba](https://mamba.readthedocs.io/en/latest/user_guide/micromamba.html) (un seul binaire statique), Redis compilé depuis les sources (pas de package serveur Redis sur conda-forge). Postgres y écoute sur le port **5433** (pas 5432, pour ne pas entrer en conflit avec un Postgres déjà installé par ailleurs sur votre machine). `pnpm local-db:down` arrête les deux ; `pnpm local-db:status` vérifie l'état.

**Si `apps/api`/`apps/worker` tournent déjà en `pnpm dev`** au moment où vous basculez le `.env`, il faut les relancer : le `.env` n'est lu qu'une fois au démarrage du process (`dotenv.config()` dans `main.ts`), pas rechargé à chaud par `nest start --watch`.

Puis, dans un autre terminal :

```bash
pnpm --filter @42markets/web dev     # front sur :3000
pnpm --filter @42markets/api dev     # API sur :4000 (ou le port de API_PORT)
```

`curl localhost:4000/health` doit répondre `200` avec l'état de Postgres et Redis une fois `docker:up` lancé.

### Comptes de démonstration (seed — développement uniquement)

Mot de passe commun : `Password123!` (jamais utilisé hors base de dev).

| Compte                   | Profil                                                                                                                           |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `customer@42markets.dev` | Jane — cliente : 4 commandes chez LoirIvoire (une par état), favoris, panier, une notification « commande prête »                |
| `merchant@42markets.dev` | Amadou — compte personnel **et** propriétaire (OWNER) de LoirIvoire (en ligne) et de Saveurs d'Afrique (en attente de validation) |
| `staff@42markets.dev`    | Fatou — membre (MEMBER) de LoirIvoire : traite les commandes, lit le stock, ne modifie ni le catalogue ni la vitrine             |
| `admin@42markets.dev`    | Administrateur plateforme                                                                                                        |

Un seul compte porte les deux espaces : après connexion, l'espace épicier s'ouvre depuis le menu du compte (« Espace épicier ») ou `/commercant`, sans se reconnecter. Un commerçant qui gère plusieurs épiceries change d'épicerie depuis l'en-tête du back-office.

## Structure

```
apps/
  web/        Next.js (App Router) — le front existant, inchangé fonctionnellement
  api/        NestJS — auth, épiceries & catalogue (public), commandes, panier, favoris, notifications, compte, back-office épicier
  worker/     Contexte NestJS standalone (pas de serveur HTTP) + une queue BullMQ "ping" de démonstration
packages/
  contracts/  Schémas Zod + types partagés entre apps/api, apps/worker et (à terme) apps/web
  db/         Schéma Prisma, migrations, client généré, seed
  config/     tsconfig, ESLint, Prettier partagés
docker/       Dockerfile(s) et configs (ex. docker/garage/garage.toml)
.github/      Workflow CI + action composite partagée
```

## Variables d'environnement

Deux fichiers, pas un seul — voir le commentaire en tête de chacun :

- **`.env`** (racine, depuis `.env.example`) : tout ce qui est partagé — Postgres, Redis, Meilisearch, stockage S3, SMTP, `API_PORT`. Lu par `docker-compose.yml`, par `apps/api`/`apps/worker` et par les commandes `pnpm db:*` lancées sur l'hôte.
- **`apps/web/.env.local`** (depuis `apps/web/.env.example`) : juste `SESSION_SECRET`. Next.js ne charge `.env`/`.env.local` que depuis son propre dossier, jamais depuis la racine du monorepo.

Détail de chaque variable : voir les commentaires dans les deux `.env.example`.

## Commandes utiles

Depuis la racine (chaque commande orchestre tous les packages concernés via Turborepo) :

| Commande                              | Effet                                                                                                                 |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                            | Lance `dev` sur tous les apps (en pratique, préférez `--filter` ci-dessus pour lancer juste ce dont vous avez besoin) |
| `pnpm build`                          | Build tous les packages/apps                                                                                          |
| `pnpm lint`                           | ESLint partout                                                                                                        |
| `pnpm typecheck`                      | `tsc --noEmit` partout                                                                                                |
| `pnpm test`                           | Tests (Vitest pour `apps/web`, Jest pour `apps/api`/`apps/worker`)                                                    |
| `pnpm db:migrate`                     | `prisma migrate deploy` (sur la base déjà en route via `docker:up`)                                                   |
| `pnpm db:seed`                        | Seed idempotent (upserts, ids stables) : 4 comptes, 2 épiceries, 36 produits, 4 commandes… — voir `packages/db/README.md` |
| `pnpm db:studio`                      | Prisma Studio                                                                                                         |
| `pnpm docker:up` / `pnpm docker:down` | Démarre/arrête l'infra (Postgres, Redis, Meilisearch, Garage, Mailpit)                                                |
| `pnpm --filter <nom> <script>`        | Cible un seul package/app (ex. `pnpm --filter @42markets/api run dev`)                                                |

Mailpit (SMTP de dev) : UI sur http://localhost:8025. Prisma Studio : `pnpm db:studio`.

## Production

Un seul serveur, tout en Docker : Caddy (HTTPS), front, API, worker (tâches planifiées), Postgres, Redis et sauvegardes quotidiennes. La procédure complète (serveur, `.env.prod`, Stripe live, mises à jour, restauration) est dans [docs/deploiement.md](docs/deploiement.md).

```bash
cp .env.prod.example .env.prod   # sur le serveur, puis remplir
./scripts/prod.sh up -d --build
```

## Choix techniques qui méritent une explication

- **cuid2, pas uuid, pas le `cuid()` de Prisma.** `@paralleldrive/cuid2`, généré côté app — Prisma n'a pas de `@default` natif pour cuid2 (son `cuid()` intégré est l'ancien cuid v1, sans rapport).
- **PostGIS.** `Shop.location` est un `Unsupported("geography(Point, 4326)")` (invisible pour le Client généré, lu/écrit uniquement en SQL brut), nullable (le Client ne peut pas le peupler via `create()`), avec un index GIST ajouté à la main dans la migration (Prisma n'a pas de syntaxe de schéma pour ça). Voir `packages/db/prisma/schema.prisma` et la migration initiale.
- **Prisma 7.** Le générateur `prisma-client` (plus `prisma-client-js`) sort du TypeScript, sans moteur Rust ; `prisma7.config.ts` porte l'URL de connexion pour Migrate/Studio/seed (`datasource { url }` dans le schéma n'est plus supporté) ; le `PrismaClient` runtime exige un driver adapter (`@prisma/adapter-pg`).
- **Garage, pas MinIO.** MinIO a cessé de distribuer gratuitement son édition communautaire (image Docker retirée, binaire `dl.min.io` renvoie 410). Garage est un remplacement S3-compatible actif et léger ; son bootstrap (`--single-node --default-bucket`) crée le bucket et la clé d'accès automatiquement au démarrage.
- **Un seul `Dockerfile`, deux `command:`.** `apps/api` et `apps/worker` partagent presque tout leur graphe de dépendances (`apps/worker` importe directement l'`AppModule` d'`apps/api`) — un seul build, `docker-compose.yml` choisit juste quel `dist/main.js` lancer.

## Troubleshooting

- **`prisma generate`/`migrate`/`seed` échoue avec « DATABASE_URL is not set »** : il manque `.env` à la racine (`cp .env.example .env`), ou vous lancez la commande depuis un autre dossier que la racine du repo.
- **Le hook Git pre-commit ne se déclenche pas** : `pnpm install` doit avoir tourné au moins une fois (son script `prepare` configure `core.hooksPath`).
- **`pnpm install` bloque sur des scripts de build ignorés** (`esbuild`, `prisma`, `@parcel/watcher`, …) : normal au tout premier install sur une machine neuve avec un pnpm plus récent que celui qui a généré `pnpm-workspace.yaml` — lancez `pnpm approve-builds --all`.
- **Build Next.js en erreur sur un type `LayoutProps`/`PageProps` introuvable** : lancez `pnpm --filter @42markets/web run build` (ou `dev`) une première fois — ces types sont générés par Next.js lui-même dans `.next/types/`, pas committés.
- **Playwright se plaint d'un navigateur manquant pendant `pnpm test`** : `pnpm --filter @42markets/web exec playwright install chromium`.
