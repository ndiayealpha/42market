# @42markets/db

Schéma Prisma, migrations, client généré et seed de démonstration.

## Modèle de données

```
User ─┬─< ShopMember >── Shop ─┬─< ShopCategory ─< Product
      │   (OWNER/MANAGER/      ├─< Order ─< OrderItem >─ Product
      │    MEMBER)             └── MerchantApplication (0..1)
      ├─< Order
      ├── Cart (0..1)
      ├─< Favorite
      ├─< Notification
      └─< Session / EmailVerificationToken / PasswordResetToken
```

| Modèle                | Rôle                                                                                                                         |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `User`                | L'identité unique. Porte l'espace personnel **et** l'espace épicier : l'accès à une épicerie vient de `ShopMember`, pas de `role`. |
| `ShopMember`          | User ↔ Shop (n-n) avec un rôle. Créé en `OWNER` pour le créateur d'une épicerie. Matrice des droits : `apps/api/src/merchant/shop-access.ts`. |
| `Shop`                | L'épicerie. `PENDING` (créée, non publique) → `ACTIVE` (listée) → `SUSPENDED` (lecture seule). Horaires en JSON validé par Zod. |
| `ShopCategory`        | Les rayons d'une épicerie (créés automatiquement à partir de `STANDARD_AISLES`, `@42markets/contracts`).                     |
| `Product`             | Un article d'une épicerie, dans un rayon : la même ligne alimente le catalogue client et l'écran « Stocks » du commerçant.   |
| `MerchantApplication` | Les données du formulaire « Ouvrir ma boutique » qui ne s'affichent jamais publiquement (SIRET, contact du gérant, Kbis).     |
| `Order` / `OrderItem` | Commande d'un client dans une épicerie. Les lignes sont un **instantané** (nom, prix, libellé) relié au produit d'origine.     |
| `Cart`                | Le panier persistant (une ligne par utilisateur, lignes en JSON — miroir du panier client).                                  |
| `Favorite`            | Favori polymorphe (produit / épicerie / recette) : pas de clé étrangère, les ids disparus sont ignorés à la lecture.         |
| `Notification`        | Notifications in-app, créées par des événements réels (ex. commande marquée prête par l'épicerie).                          |

### Règles de suppression

- `Shop` → `ShopMember`, `ShopCategory`, `Product`, `MerchantApplication` : **Cascade**.
- `Shop` ← `Order` : **Restrict** — une épicerie avec un historique ne se supprime pas (on la suspend).
- `User` ← `ShopMember` : **Restrict** — on ne supprime pas en silence le propriétaire d'une épicerie.
- `ShopCategory` ← `Product` : **Restrict** — un rayon qui contient des produits ne se supprime pas.
- `Product` ← `OrderItem` : **SetNull** — la ligne de commande garde son instantané.

### États calculés, jamais stockés

Rupture (`stockQuantity = 0`), stock bas (`≤ lowStockThreshold`), promotion en cours (`compareAtPrice > price` dans la fenêtre `promoStartsAt`/`promoEndsAt`), date courte (`expiresAt` à 3 jours), nouveauté (créé il y a moins de 14 jours) : tous calculés dans `apps/api/src/catalog/product-rules.ts`. Côté commandes, « en préparation » = `PREPARING` + `preparationStartedAt` renseigné.

### Règles métier côté API

- Le **prix d'une commande est relu en base** (le client n'envoie que `productId` + quantité) ; le stock est **réservé** à la commande (décrément conditionnel, atomique) et **restitué** si l'épicerie refuse la commande.
- Toute route du back-office est sous `/api/v1/merchant/shops/:shopId/…` et vérifie la ligne `shop_members` de l'utilisateur authentifié : modifier l'id dans l'URL ne donne accès à rien (404).

## PostGIS

`Shop.location` est un `Unsupported("geography(Point, 4326)")` : invisible pour le client généré, lu/écrit en SQL brut (`$queryRaw` / `$executeRaw`), indexé par un index GIST écrit à la main dans la migration `init`. Prisma ne voit pas cet index : chaque `migrate diff` propose de le supprimer — **retirer cette ligne** des migrations générées (voir les commentaires en tête des migrations).

## Migrations

| Migration                                      | Contenu                                                                                                        |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `…_shops_dynamic`                              | Fiche épicerie complète (statut, image, note, adresse, horaires, promo), `shop_categories`, `merchant_applications` |
| `…_shop_members_products_orders`               | `shop_members` (reprend `shops.owner_id` en OWNER puis supprime la colonne), `products`, `orders.shop_id` (repris de `store_slug`), préparation des lignes |
| `…_order_preparation_started_at`               | Horodatage du début de préparation                                                                             |

Les reprises de données sont écrites à la main dans les migrations : aucune information n'est perdue.

## Seed

`pnpm db:seed` (depuis la racine) — idempotent : identifiants stables + `upsert`, ne supprime ni ne réécrit rien d'autre que les lignes de démo (le stock, les dates et les paniers ne sont posés qu'à la création, pour ne pas écraser ce qui a été modifié depuis le back-office). Comptes : voir le README racine.
