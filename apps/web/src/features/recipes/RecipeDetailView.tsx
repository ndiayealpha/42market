"use client";

import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { Container } from "@/src/components/layout/Container/Container";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { useRecipe } from "@/src/hooks/useRecipe";
import { useRecipes } from "@/src/hooks/useRecipes";

import { RecipeDetailTemplate } from "./RecipeDetailTemplate";

export interface RecipeDetailViewProps {
  slug: string;
}

function RecipeDetailSkeleton() {
  return (
    <Container className="flex flex-col gap-6 py-6">
      <Skeleton height={380} radius="2xl" />
      <Skeleton height={200} radius="2xl" />
    </Container>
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
