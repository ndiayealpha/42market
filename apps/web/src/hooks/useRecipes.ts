"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { type RecipeSortOption, RECIPE_PAGE_SIZE } from "@/src/domain/recipe";
import type { TerroirRegionSlug } from "@/src/domain/terroir";
import { recipesRepository } from "@/src/services/recipes.repository";

/** One page of the published recipes, filtered/sorted by apps/api. */
export function useRecipes(
  params: {
    region?: TerroirRegionSlug | "all";
    sort?: RecipeSortOption;
    page?: number;
    limit?: number;
  } = {},
) {
  const limit = params.limit ?? RECIPE_PAGE_SIZE;
  const page = params.page ?? 1;
  const query = useQuery({
    queryKey: [
      "recipes",
      "list",
      params.region ?? "all",
      params.sort ?? "recent",
      page,
      limit,
    ],
    queryFn: () =>
      recipesRepository.list({
        region: params.region,
        sort: params.sort,
        cursor: (page - 1) * limit,
        limit,
      }),
    placeholderData: keepPreviousData,
  });

  return {
    recipes: query.data?.recipes ?? [],
    totalCount: query.data?.totalCount ?? 0,
    regionCounts: query.data?.regionCounts ?? [],
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
}
