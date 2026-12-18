import { formatEditorialTag } from "@/src/domain/catalog";
import { searchArticles } from "@/src/domain/article";
import {
  filterSearchGroups,
  normalizeSearchQuery,
  SEARCH_GROUP_MAX_PRODUCTS,
  sortSearchGroups,
  type SearchCrossLink,
  type SearchFiltersState,
  type SearchResultsSummary,
  type SearchStoreGroup,
} from "@/src/domain/search";
import type { SearchResultProduct } from "@/src/domain/product-cards";
import { ARTICLES } from "@/src/data/articles.mock";
import { routes } from "@/src/lib/routing/routes";
import { formatDistance } from "@/src/lib/format";
import { recipesRepository } from "@/src/services/recipes.repository";
import { type ProductDto, productsApi, shopsApi } from "@/src/services/shops.api";

/** Every listed shop is in Saint-Étienne today; the label follows the shops actually returned. */
const DEFAULT_CITY_LABEL = "Saint-Étienne";

export interface SearchRepository {
  search(query: string, filters: SearchFiltersState): Promise<SearchResultsSummary>;
}

/** "Voir aussi dans le Carnet / Recettes" — real matches against the published recipes (apps/api) and the articles, independent of whether any product matched. A recipes outage only drops the recipe links. */
async function buildCrossLinks(normalizedQuery: string): Promise<SearchCrossLink[]> {
  if (!normalizedQuery) return [];

  const matchingRecipes = await recipesRepository
    .list({ q: normalizedQuery, limit: 3 })
    .then((page) => page.recipes)
    .catch(() => []);
  const matchingArticles = searchArticles(ARTICLES, normalizedQuery).slice(0, 3);

  return [
    ...matchingRecipes.map((recipe) => ({ label: `Recette : ${recipe.title}`, href: routes.main.recipeDetail(recipe.slug) })),
    ...matchingArticles.map((article) => ({ label: `Carnet du terroir : ${article.title}`, href: routes.main.carnetArticle(article.slug) })),
  ];
}

function toSearchProduct(dto: ProductDto): SearchResultProduct {
  const percent = dto.compareAtPrice ? Math.round((1 - dto.price / dto.compareAtPrice) * 100) : 0;
  return {
    id: dto.id,
    slug: dto.slug,
    name: dto.name,
    packagingLabel: dto.packagingLabel,
    price: dto.price,
    image: { src: dto.imageUrl ?? undefined, alt: dto.name },
    storeSlug: dto.storeSlug,
    storeName: dto.storeName,
    isOutOfStock: dto.isOutOfStock,
    badge: percent > 0 ? { kind: "discount", percent } : undefined,
    annotation: dto.compareAtPrice != null ? { kind: "compareAt", amount: dto.compareAtPrice } : undefined,
    editorialTag: dto.tag ? formatEditorialTag(dto.tag) : undefined,
  };
}

/**
 * Full-text over every ACTIVE shop's catalog (`GET /products?q=`), grouped
 * by shop with each shop's real rating/distance/pickup time
 * (`GET /shops`). Recipes/articles cross-links are editorial content.
 */
function singleCity(cities: Array<string | undefined>): string {
  const distinct = new Set(cities);
  const [only] = distinct;
  return distinct.size === 1 && only ? only : "";
}

export const searchRepository: SearchRepository = {
  async search(query, filters) {
    const normalizedQuery = normalizeSearchQuery(query);
    // An empty query is its own "requête vide" state — never the whole catalog.
    if (!normalizedQuery) {
      return { query: normalizedQuery, totalResults: 0, totalStoresWithResults: 0, cityLabel: DEFAULT_CITY_LABEL, groups: [], crossLinks: [] };
    }

    const [products, stores, crossLinks] = await Promise.all([
      productsApi.search({ q: normalizedQuery, limit: 100 }),
      shopsApi.list(),
      buildCrossLinks(normalizedQuery),
    ]);
    const byStore = new Map<string, ProductDto[]>();
    for (const product of products) byStore.set(product.storeSlug, [...(byStore.get(product.storeSlug) ?? []), product]);

    const groups: SearchStoreGroup[] = [...byStore.entries()].flatMap(([storeSlug, matches]) => {
      const store = stores.find((candidate) => candidate.id === storeSlug);
      if (!store) return [];
      const promoCount = matches.filter((product) => product.compareAtPrice != null).length;
      const sorted = filters.sort === "price-asc" ? [...matches].sort((a, b) => a.price - b.price) : matches;
      return [
        {
          slug: store.id,
          name: store.name,
          rating: store.rating > 0 ? { average: store.rating } : undefined,
          pickupLabel: `Express : prêt en ${store.pickupMinutes} min aux heures d'ouverture`,
          distanceLabel: formatDistance(store.distanceMeters),
          distanceMeters: store.distanceMeters,
          highlight:
            promoCount > 0
              ? { kind: "neutral" as const, text: `${promoCount} article${promoCount > 1 ? "s" : ""} en promotion` }
              : { kind: "neutral" as const, text: "Résultat trouvé dans le catalogue de l'épicerie" },
          resultsLink: { kind: "catalog" as const, totalCount: matches.length, href: routes.main.epicerieRayons(store.id) },
          products: sorted.slice(0, SEARCH_GROUP_MAX_PRODUCTS).map(toSearchProduct),
        },
      ];
    });

    const visible = sortSearchGroups(filterSearchGroups(groups, filters), filters.sort);
    return {
      query: normalizedQuery,
      totalResults: visible.reduce((sum, group) => sum + (group.resultsLink.kind === "catalog" ? group.resultsLink.totalCount : group.products.length), 0),
      totalStoresWithResults: visible.length,
      // "… à Saint-Étienne" only when every listed épicerie is there: a far-away result must not be counted as local.
      cityLabel: singleCity(visible.map((group) => stores.find((store) => store.id === group.slug)?.city)),
      groups: visible,
      crossLinks,
    };
  },
};
