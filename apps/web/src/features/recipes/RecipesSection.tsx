"use client";

import { ButtonLink } from "@/src/components/atoms/Button/ButtonLink";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { Section } from "@/src/components/layout/Section/Section";
import { formatRecipeCountLabel, recipesWithPhotoFirst } from "@/src/domain/recipe";
import { useRecipes } from "@/src/hooks/useRecipes";
import { routes } from "@/src/lib/routing/routes";

import { RecipesRail } from "./RecipesRail";

/** Home rail: the latest published recipes, those with a photo of their dish first. Hidden while loading, on error, or when none is published. */
const HOME_RECIPES_LIMIT = 8;

export function RecipesSection() {
  const { recipes: latest, totalCount } = useRecipes({ limit: HOME_RECIPES_LIMIT });
  // The ones with a photo of their dish lead the rail.
  const recipes = recipesWithPhotoFirst(latest);
  if (recipes.length === 0) return null;

  return (
    <Section
      id="recipes"
      title="Les recettes du terroir à cuisiner chez vous"
      action={
        <ButtonLink
          href={routes.main.recipes}
          variant="soft"
          icon={<Icon name="arrow-right" size={16} />}
        >
          Voir tout ({formatRecipeCountLabel(totalCount)})
        </ButtonLink>
      }
    >
      <RecipesRail recipes={recipes} />
    </Section>
  );
}
