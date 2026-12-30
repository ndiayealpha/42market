"use client";

import { useQuery } from "@tanstack/react-query";

import type { Article } from "@/src/domain/article";
import { recipeBasketShops, searchBasketShops, type ArticleBasketShop } from "@/src/domain/article-basket";
import { useNearbyStores } from "@/src/hooks/useNearbyStores";
import { useRecipe } from "@/src/hooks/useRecipe";
import { productsApi } from "@/src/services/shops.api";

/** `GET /products?shops=` keeps at most this many slugs. */
const MAX_SHOPS = 50;

/**
 * The shops able to sell the article's shopping list: the linked recipe's
 * ingredients (as on the recipe page), else a catalog search for the article's
 * terms among the shops within the header's radius. Empty = no shopping block.
 */
export function useArticleBasketShops(article: Article | null): { shops: ArticleBasketShop[]; servings?: number } {
  const { recipe } = useRecipe(article?.linkedRecipeSlug ?? null);
  const { nearby, isLoading } = useNearbyStores();
  const terms = article?.linkedRecipeSlug ? [] : (article?.basket?.searchTerms ?? []);
  const shopSlugs = [...nearby]
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, MAX_SHOPS)
    .map((store) => store.id);

  const search = useQuery({
    queryKey: ["articles", "basket", terms, shopSlugs],
    enabled: terms.length > 0 && !isLoading && shopSlugs.length > 0,
    queryFn: () =>
      Promise.all(terms.map(async (term) => ({ term, products: await productsApi.search({ q: term, shops: shopSlugs.join(","), limit: 100 }) }))),
  });

  if (recipe) return { shops: recipeBasketShops(recipe), servings: recipe.servings };
  return { shops: searchBasketShops(search.data ?? [], shopSlugs) };
}
