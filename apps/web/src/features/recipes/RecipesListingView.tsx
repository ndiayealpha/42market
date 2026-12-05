"use client";

import { useRouter } from "next/navigation";

import {
  getRecipeTotalPages,
  RECIPE_PAGE_SIZE,
  type RecipeSortOption,
} from "@/src/domain/recipe";
import type { TerroirRegionSlug } from "@/src/domain/terroir";
import { useRecipes } from "@/src/hooks/useRecipes";
import { routes } from "@/src/lib/routing/routes";

import { RecipesListingTemplate } from "./RecipesListingTemplate";

export interface RecipesListingViewProps {
  region: TerroirRegionSlug | "all";
  sort: RecipeSortOption;
  page: number;
}

/** One page of recipes at a time — apps/api filters by region, sorts and pages; the region chips' counts come with it. */
export function RecipesListingView({
  region,
  sort,
  page,
}: RecipesListingViewProps) {
  const router = useRouter();
  const { recipes, totalCount, regionCounts, isLoading, isError, refetch } =
    useRecipes({ region, sort, page });
  const totalPages = getRecipeTotalPages(totalCount);
  const allRegionsCount =
    regionCounts.find((entry) => entry.region === "all")?.count ?? 0;

  function buildHref(overrides: {
    region?: TerroirRegionSlug | "all";
    sort?: RecipeSortOption;
    page?: number;
  }): string {
    const nextRegion = overrides.region ?? region;
    const nextSort = overrides.sort ?? sort;
    const nextPage =
      overrides.page ?? (overrides.region || overrides.sort ? 1 : page);
    const params = new URLSearchParams();
    if (nextRegion !== "all") params.set("region", nextRegion);
    if (nextSort !== "recent") params.set("tri", nextSort);
    if (nextPage !== 1) params.set("page", String(nextPage));
    const query = params.toString();
    return query ? `${routes.main.recipes}?${query}` : routes.main.recipes;
  }

  const from = recipes.length === 0 ? 0 : (page - 1) * RECIPE_PAGE_SIZE + 1;
  const to = recipes.length === 0 ? 0 : from + recipes.length - 1;

  return (
    <RecipesListingTemplate
      totalRecipeCount={allRegionsCount}
      pageItems={recipes}
      filteredCount={totalCount}
      from={from}
      to={to}
      sort={sort}
      onSortChange={(nextSort) => router.push(buildHref({ sort: nextSort }))}
      regionCounts={regionCounts}
      activeRegion={region}
      buildRegionHref={(nextRegion) => buildHref({ region: nextRegion })}
      page={page}
      totalPages={totalPages}
      buildPageHref={(nextPage) => buildHref({ page: nextPage })}
      isLoading={isLoading}
      isError={isError}
      onRetry={refetch}
    />
  );
}
