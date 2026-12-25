"use client";

import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { useRecipe } from "@/src/hooks/useRecipe";
import { useRecipes } from "@/src/hooks/useRecipes";

import { RecipeDetailTemplate } from "./RecipeDetailTemplate";

export interface RecipeDetailViewProps {
  slug: string;
}

function RecipeDetailSkeleton() {
  return (
    <div className="mk-square mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 pt-3 pb-10">
      <Skeleton height={520} />
      <Skeleton height={320} />
    </div>
  );
}

/** Related recipes are picked from the latest published ones (same region first). */
const RELATED_POOL_SIZE = 24;

/** Mirrors `ProductDetailView`'s shape: the page.tsx already validated/404'd server-side for SEO — this re-fetches client-side for live stock/prices on the ingredients and the favorites join. */
export function RecipeDetailView({ slug }: RecipeDetailViewProps) {
  const { recipe, isLoading, isError, refetch } = useRecipe(slug);
  const related = useRecipes({ limit: RELATED_POOL_SIZE });
  const totalRecipeCount =
    related.regionCounts.find((entry) => entry.region === "all")?.count ??
    related.totalCount;

  return (
    <AsyncSection
      isLoading={isLoading}
      isError={isError}
      onRetry={refetch}
      skeleton={<RecipeDetailSkeleton />}
    >
      {recipe && (
        <RecipeDetailTemplate
          recipe={recipe}
          relatedRecipes={related.recipes}
          totalRecipeCount={totalRecipeCount}
        />
      )}
    </AsyncSection>
  );
}
