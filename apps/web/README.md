Next.js app ([create-next-app](https://nextjs.org/docs/app/api-reference/cli/create-next-app)), part of the 42 Markets monorepo — see the [root README](../../README.md) for the full setup (`pnpm docker:up`, env vars, etc.).

## Getting started

From the repo root:

```bash
pnpm --filter @42markets/web dev
```

Open [http://localhost:3000](http://localhost:3000). The page auto-updates as you edit `app/page.tsx`.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font).

## Conventions

- **Aucun conteneur de liste ne scrolle verticalement.** Le scroll vertical appartient à la page. Un rail/carrousel horizontal (`Carousel`, `ProductRail`) peut scroller en X, jamais en Y — `rowHeights` y est une hauteur _minimale_ (`minmax(Hpx, auto)`), jamais une hauteur fixe : `overflow-x-auto` force `overflow-y` à `auto` (règle CSS, pas de moyen d'isoler un seul axe), donc toute hauteur figée sur un conteneur qui défile horizontalement finit par couper du contenu en silence (scrollbar masquée). Voir `getCarouselRowTemplate` dans `src/components/organisms/Carousel/Carousel.tsx` et son test. Un vrai scroll interne reste acceptable pour une modale, un menu déroulant ou un drawer (ex. le panier), pas pour une liste de cartes/produits.

## Learn more

- [Next.js Documentation](https://nextjs.org/docs)
- [Learn Next.js](https://nextjs.org/learn)
- [Next.js GitHub repository](https://github.com/vercel/next.js)
